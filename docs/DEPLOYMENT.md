# FileFlow Deployment Guide

This guide covers deploying FileFlow to production environments.

## Prerequisites

- Docker and Docker Compose (or Kubernetes)
- PostgreSQL 14+ database
- Redis 6+ instance
- S3-compatible storage (AWS S3, MinIO, DigitalOcean Spaces, etc.)
- Domain name with SSL certificate
- Node.js 18+ (for building)

## Deployment Options

### Option 1: Docker Compose (Recommended for Small-Medium Scale)

This is the simplest deployment option, suitable for single-server deployments.
Current project decision: use plain Docker Compose (without `deploy.replicas`), and scale via `docker compose --scale`.

#### 1. Build Production Images

```bash
# Build all images
docker build -f docker/Dockerfile.api -t fileflow-api:latest .
docker build -f docker/Dockerfile.workers -t fileflow-workers:latest .
docker build -f docker/Dockerfile.web -t fileflow-web:latest .
```

#### 2. Create Production docker-compose.yml

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: fileflow
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
    restart: unless-stopped

  api:
    image: fileflow-api:latest
    environment:
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/fileflow
      REDIS_HOST: redis
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      JWT_SECRET: ${JWT_SECRET}
      S3_ENDPOINT: ${S3_ENDPOINT}
      S3_ACCESS_KEY_ID: ${S3_ACCESS_KEY_ID}
      S3_SECRET_ACCESS_KEY: ${S3_SECRET_ACCESS_KEY}
    depends_on:
      - postgres
      - redis
    restart: unless-stopped

  workers:
    image: fileflow-workers:latest
    environment:
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/fileflow
      REDIS_HOST: redis
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      S3_ENDPOINT: ${S3_ENDPOINT}
      S3_ACCESS_KEY_ID: ${S3_ACCESS_KEY_ID}
      S3_SECRET_ACCESS_KEY: ${S3_SECRET_ACCESS_KEY}
    depends_on:
      - postgres
      - redis
    restart: unless-stopped

  web:
    image: fileflow-web:latest
    environment:
      NEXT_PUBLIC_API_URL: https://api.yourdomain.com
    ports:
      - "3000:3000"
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - web
      - api
    restart: unless-stopped

volumes:
  postgres_data:
  redis_data:
```

#### 3. Configure Nginx

Create `nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream api {
        server api:3001;
    }

    upstream web {
        server web:3000;
    }

    # Redirect HTTP to HTTPS
    server {
        listen 80;
        server_name yourdomain.com api.yourdomain.com;
        return 301 https://$server_name$request_uri;
    }

    # API Server
    server {
        listen 443 ssl http2;
        server_name api.yourdomain.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        location / {
            proxy_pass http://api;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }

    # Web Server
    server {
        listen 443 ssl http2;
        server_name yourdomain.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        location / {
            proxy_pass http://web;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
    }
}
```

#### 4. Deploy

```bash
# Set environment variables
export DB_USER=fileflow
export DB_PASSWORD=your-secure-password
export REDIS_PASSWORD=your-redis-password
export JWT_SECRET=your-jwt-secret

# Start services
docker-compose -f docker-compose.prod.yml up -d

# Check migration status + run safe deploy
docker exec fileflow-api npm run db:migrate:status
docker exec fileflow-api npm run db:migrate:deploy

# Check logs
docker-compose logs -f
```

### Option 2: Kubernetes (Recommended for Large Scale)

#### 1. Create Kubernetes Manifests

**api-deployment.yaml**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: fileflow-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: fileflow-api
  template:
    metadata:
      labels:
        app: fileflow-api
    spec:
      containers:
      - name: api
        image: fileflow-api:latest
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: fileflow-secrets
              key: database-url
        - name: REDIS_HOST
          value: redis-service
        ports:
        - containerPort: 3001
```

**workers-deployment.yaml**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: fileflow-workers
spec:
  replicas: 5
  selector:
    matchLabels:
      app: fileflow-workers
  template:
    metadata:
      labels:
        app: fileflow-workers
    spec:
      containers:
      - name: workers
        image: fileflow-workers:latest
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: fileflow-secrets
              key: database-url
```

#### 2. Deploy to Kubernetes

```bash
# Create secrets
kubectl create secret generic fileflow-secrets \
  --from-literal=database-url=$DATABASE_URL \
  --from-literal=jwt-secret=$JWT_SECRET \
  --from-literal=s3-access-key=$S3_ACCESS_KEY_ID \
  --from-literal=s3-secret-key=$S3_SECRET_ACCESS_KEY

# Deploy
kubectl apply -f k8s/

# Check status
kubectl get pods
kubectl logs -f deployment/fileflow-api
```

## Database Migration

Always run migrations before deploying new code:

```bash
# Using npm
npm run db:migrate:status
npm run db:migrate:deploy

# Using Docker
docker exec -it fileflow-api npm run db:migrate:status
docker exec -it fileflow-api npm run db:migrate:deploy

# Using Kubernetes
kubectl exec -it deployment/fileflow-api -- npm run db:migrate:status
kubectl exec -it deployment/fileflow-api -- npm run db:migrate:deploy
```

## Environment Variables

### Required Production Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@host:5432/fileflow
DATABASE_POOL_MIN=5
DATABASE_POOL_MAX=20

# Redis
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

# S3 Storage
S3_ENDPOINT=https://s3.amazonaws.com
S3_REGION=us-east-1
S3_BUCKET=fileflow-production
S3_ACCESS_KEY_ID=your-access-key
S3_SECRET_ACCESS_KEY=your-secret-key
S3_USE_SSL=true

# JWT
JWT_SECRET=your-very-long-random-secret-key
JWT_REFRESH_SECRET=your-refresh-secret-key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# OAuth (Optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Email
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=your-sendgrid-api-key
EMAIL_FROM=noreply@yourdomain.com

# App
APP_NAME=FileFlow
APP_URL=https://yourdomain.com
API_URL=https://api.yourdomain.com
NODE_ENV=production
```

## Scaling

### Horizontal Scaling

**API Servers**: Scale based on CPU/memory usage
```bash
# Docker
docker-compose up -d --scale api=5

# Kubernetes
kubectl scale deployment fileflow-api --replicas=10
```

**Workers**: Scale based on queue length
```bash
# Docker
docker-compose up -d --scale workers=10

# Kubernetes
kubectl scale deployment fileflow-workers --replicas=20
```

### Vertical Scaling

Increase resources per container:

```yaml
resources:
  requests:
    memory: "512Mi"
    cpu: "500m"
  limits:
    memory: "2Gi"
    cpu: "2000m"
```

## Monitoring

### Health Checks

**API Health Endpoint**: `GET /api/health`

**Worker Health**: Monitor Redis queue length

### Recommended Tools

- **APM**: Datadog, New Relic, or Sentry
- **Logs**: ELK Stack, Loki, or CloudWatch
- **Metrics**: Prometheus + Grafana
- **Uptime**: UptimeRobot, Pingdom

### Metrics to Monitor

- API response times
- Job processing times
- Queue lengths
- Error rates
- Database connection pool usage
- Redis memory usage
- S3 upload/download speeds

## Backup & Recovery

### Database Backups

```bash
# Automated daily backup
0 2 * * * pg_dump $DATABASE_URL > /backups/fileflow-$(date +\%Y\%m\%d).sql

# Point-in-time recovery
# Enable WAL archiving in PostgreSQL
```

### S3 Backup

Use S3 versioning and lifecycle policies:

```json
{
  "Rules": [{
    "Status": "Enabled",
    "Transitions": [{
      "Days": 30,
      "StorageClass": "GLACIER"
    }]
  }]
}
```

## Security Checklist

- [ ] Use HTTPS everywhere (SSL/TLS certificates)
- [ ] Set strong JWT secrets (64+ random characters)
- [ ] Enable rate limiting on all endpoints
- [ ] Use environment variables for secrets (never commit)
- [ ] Enable CORS only for your domain
- [ ] Use prepared statements (TypeORM does this)
- [ ] Enable RLS policies in PostgreSQL
- [ ] Regularly update dependencies
- [ ] Enable audit logging
- [ ] Use S3 bucket policies to restrict access
- [ ] Enable Redis password authentication
- [ ] Set up firewall rules
- [ ] Use secrets management (AWS Secrets Manager, Vault)

## Troubleshooting

### API Won't Start

```bash
# Check logs
docker logs fileflow-api

# Common issues:
# - Database connection failed: Check DATABASE_URL
# - Redis connection failed: Check REDIS_HOST
# - Port already in use: Change PORT in env
```

### Workers Not Processing Jobs

```bash
# Check worker logs
docker logs fileflow-workers

# Check Redis queue
redis-cli -h $REDIS_HOST LLEN bull:pdf-processing:wait

# Manually trigger a job
redis-cli -h $REDIS_HOST LPUSH bull:pdf-processing:wait '{"data":{"test":true}}'
```

### High Memory Usage

- Increase worker concurrency limits
- Scale horizontally instead of vertically
- Optimize PDF processing (use streaming)
- Enable garbage collection

## CI/CD Pipeline

Example GitHub Actions workflow:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Build images
        run: |
          docker build -f docker/Dockerfile.api -t fileflow-api .
          docker build -f docker/Dockerfile.workers -t fileflow-workers .
          docker build -f docker/Dockerfile.web -t fileflow-web .
      
      - name: Push to registry
        run: |
          docker push fileflow-api:latest
          docker push fileflow-workers:latest
          docker push fileflow-web:latest
      
      - name: Deploy to production
        run: |
          ssh user@server "docker-compose pull && docker-compose up -d"
```

## Performance Optimization

1. **Database**: Add indexes, use connection pooling
2. **Redis**: Use pipelining, enable persistence
3. **S3**: Use CloudFront CDN for downloads
4. **API**: Enable compression, use caching headers
5. **Workers**: Process files in streams, not memory

## Cost Optimization

- Use S3 Intelligent-Tiering
- Enable Redis eviction policies
- Auto-scale workers based on queue length
- Use spot instances for workers
- Implement file cleanup scheduler
