# FileFlow Monitoring Guide

This guide covers the monitoring setup for FileFlow using Prometheus, Grafana, and Alertmanager.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌──────────────┐
│  Prometheus │────▶│ Alertmanager │────▶│    Slack     │
└─────────────┘     └──────────────┘     └──────────────┘
       │
       │ scrapes
       ▼
┌─────────────────────────────────────────────┐
│           Application Metrics                │
├─────────────────────────────────────────────┤
│  • API Server (port 3001/metrics)           │
│  • Workers (port 3002/metrics)              │
│  • PostgreSQL (postgres-exporter:9187)      │
│  • Redis (redis-exporter:9121)              │
│  • Node metrics (node-exporter:9100)        │
└─────────────────────────────────────────────┘
       │
       ▼
┌─────────────┐
│   Grafana   │
└─────────────┘
```

## Quick Start

### 1. Start Monitoring Stack

```bash
cd monitoring
docker-compose -f docker-compose.monitoring.yml up -d
```

### 2. Access Dashboards

- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3030 (admin/admin)
- **Alertmanager**: http://localhost:9093

### 3. Configure Slack Alerts

Edit `monitoring/alertmanager.yml`:

```yaml
global:
  slack_api_url: 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL'
```

## Metrics Available

### API Metrics

- `http_requests_total` - Total HTTP requests by status code
- `http_request_duration_seconds` - Request latency histogram
- `active_connections` - Current active connections
- `database_pool_size` - Current database connections
- `cache_hit_rate` - Redis cache hit rate

### Worker Metrics

- `job_processing_duration_seconds` - Job processing time
- `jobs_processed_total` - Total jobs processed by type
- `jobs_failed_total` - Total failed jobs
- `bull_queue_waiting` - Jobs waiting in queue
- `bull_queue_active` - Jobs currently processing

### Database Metrics

- `pg_stat_database_numbackends` - Active connections
- `pg_stat_database_xact_commit` - Transaction commits
- `pg_stat_database_conflicts` - Database conflicts
- `pg_database_size_bytes` - Database size

### Redis Metrics

- `redis_memory_used_bytes` - Memory usage
- `redis_connected_clients` - Connected clients
- `redis_commands_processed_total` - Total commands processed
- `redis_keyspace_hits_total` - Cache hits

## Alerts

### Critical Alerts

1. **APIDown** - API server is unreachable for 2+ minutes
2. **LowDiskSpace** - Less than 10% disk space remaining
3. **DatabasePoolExhausted** - Too many database connections

### Warning Alerts

1. **HighErrorRate** - Error rate above 5% for 5 minutes
2. **HighResponseTime** - 95th percentile response time > 2s
3. **HighQueueLength** - More than 1000 jobs in queue
4. **RedisMemoryHigh** - Redis using >90% of memory
5. **HighCPUUsage** - CPU usage >80% for 10 minutes
6. **HighMemoryUsage** - Memory usage >90%

## Grafana Dashboards

### Creating a Dashboard

1. Go to http://localhost:3030
2. Login (admin/admin)
3. Click **+** → **Import**
4. Use dashboard ID or JSON

### Recommended Community Dashboards

- **Node Exporter Full**: Dashboard ID `1860`
- **PostgreSQL Database**: Dashboard ID `9628`
- **Redis Dashboard**: Dashboard ID `11835`

### Custom FileFlow Dashboard

Create panels for:
- Request rate (RPS)
- Error rate
- Response time (p50, p95, p99)
- Active jobs by type
- Queue length over time
- Database connection pool
- Redis memory usage

## Setting Up Alerts

### Email Alerts

Edit `monitoring/alertmanager.yml`:

```yaml
receivers:
  - name: 'email-notifications'
    email_configs:
      - to: 'ops@yourdomain.com'
        from: 'alerts@yourdomain.com'
        smarthost: 'smtp.gmail.com:587'
        auth_username: 'alerts@yourdomain.com'
        auth_password: 'your-app-password'
```

### PagerDuty Integration

```yaml
receivers:
  - name: 'pagerduty'
    pagerduty_configs:
      - service_key: 'YOUR_PAGERDUTY_KEY'
        description: '{{ .CommonAnnotations.summary }}'
```

## Prometheus Queries

### Useful PromQL Queries

**Request rate (last 5 minutes)**
```promql
rate(http_requests_total[5m])
```

**Error rate**
```promql
rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m])
```

**95th percentile latency**
```promql
histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))
```

**Jobs in queue**
```promql
bull_queue_waiting{queue="pdf-processing"}
```

**Database connections**
```promql
pg_stat_database_numbackends{datname="fileflow"}
```

## Production Best Practices

### 1. Data Retention

Set retention in `prometheus.yml`:

```yaml
storage:
  tsdb:
    retention.time: 30d
    retention.size: 50GB
```

### 2. High Availability

Run multiple Prometheus instances:

```yaml
prometheus-1:
  image: prom/prometheus
  # ... config

prometheus-2:
  image: prom/prometheus
  # ... same config
```

### 3. Remote Storage

For long-term storage, use Cortex or Thanos:

```yaml
remote_write:
  - url: http://cortex:9009/api/prom/push
```

### 4. Backup Grafana

```bash
# Backup Grafana data
docker run --rm -v grafana_data:/source -v $(pwd):/backup \
  alpine tar -czf /backup/grafana-backup.tar.gz -C /source .
```

### 5. Secure Access

Enable authentication in `prometheus.yml`:

```yaml
basic_auth_users:
  admin: $2y$10$...  # bcrypt hash
```

## Troubleshooting

### Prometheus not scraping targets

```bash
# Check targets
curl http://localhost:9090/api/v1/targets

# Check if metrics endpoint is accessible
curl http://api:3001/metrics
```

### Grafana not showing data

1. Check datasource configuration
2. Verify Prometheus is running
3. Check query in Prometheus UI first
4. Review Grafana logs: `docker logs fileflow-grafana`

### Alerts not firing

1. Check alert rules syntax
2. Verify Alertmanager is running
3. Test alert manually in Prometheus UI
4. Check Alertmanager logs

## Advanced Monitoring

### Custom Metrics in API

Install Prometheus client:

```typescript
import { register, Counter, Histogram } from 'prom-client';

// Create metrics
const httpRequestCounter = new Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'path', 'status']
});

const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  buckets: [0.1, 0.5, 1, 2, 5]
});

// Expose metrics endpoint
app.get('/metrics', (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(register.metrics());
});
```

### Tracing with Jaeger

Add distributed tracing:

```yaml
jaeger:
  image: jaegertracing/all-in-one:latest
  ports:
    - "16686:16686"
    - "14268:14268"
```

## Cost Optimization

1. **Reduce scrape frequency** for non-critical metrics
2. **Use recording rules** for expensive queries
3. **Set appropriate retention** policies
4. **Use remote storage** with cheaper options

## Monitoring Checklist

- [ ] Prometheus scraping all targets
- [ ] Grafana dashboards created
- [ ] Alertmanager configured
- [ ] Slack/Email notifications working
- [ ] Alert thresholds tuned
- [ ] Data retention configured
- [ ] Backups automated
- [ ] Access secured
- [ ] Documentation updated
- [ ] Team trained on dashboards

## Support

For issues or questions:
- Check Prometheus logs: `docker logs fileflow-prometheus`
- Check Grafana logs: `docker logs fileflow-grafana`
- Prometheus documentation: https://prometheus.io/docs/
- Grafana documentation: https://grafana.com/docs/
