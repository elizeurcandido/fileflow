# Infrastructure Services Configuration

This document provides detailed configuration and usage instructions for Redis and S3 services in the FileFlow API.

## Redis Service

The Redis service (`RedisService`) provides a comprehensive wrapper around ioredis with helpers for caching, rate limiting, and pub/sub.

### Location
[apps/api/src/common/services/redis.service.ts](file:///c:/Users/elize/OneDrive/Desktop/Projeto%20PDF/apps/api/src/common/services/redis.service.ts)

### Features

- **Basic Operations**: get, set, del, exists, expire
- **Hash Operations**: hset, hget, hgetall, hdel
- **Counters**: incr, decr
- **Pub/Sub**: publish, subscribe
- **Caching Helpers**: cacheSet, cacheGet (with JSON serialization)
- **Rate Limiting**: checkRateLimit helper

### Usage Examples

```typescript
import { RedisService } from './common/services/redis.service';

@Injectable()
export class MyService {
  constructor(private redisService: RedisService) {}

  // Basic caching
  async cacheUserData(userId: string, data: any) {
    await this.redisService.cacheSet(`user:${userId}`, data, 3600); // 1 hour TTL
  }

  async getUserData(userId: string) {
    return this.redisService.cacheGet<User>(`user:${userId}`);
  }

  // Rate limiting
  async checkUserRateLimit(userId: string) {
    const { allowed, remaining } = await this.redisService.checkRateLimit(
      `ratelimit:${userId}`,
      100, // 100 requests
      3600 // per hour
    );

    if (!allowed) {
      throw new TooManyRequestsException();
    }
  }

  // Pub/Sub
  async notifyJobComplete(jobId: string) {
    await this.redisService.publish('job-completed', JSON.stringify({ jobId }));
  }
}
```

## S3 Service

The S3 service (`S3Service`) provides file storage operations compatible with AWS S3 and MinIO.

### Location
[apps/api/src/common/services/s3.service.ts](file:///c:/Users/elize/OneDrive/Desktop/Projeto%20PDF/apps/api/src/common/services/s3.service.ts)

### Features

- **Upload**: Single file upload with automatic key generation
- **Download**: Get files as Buffer or Stream
- **Delete**: Single or bulk delete
- **Signed URLs**: Generate temporary access URLs
- **Metadata**: Get file information
- **Bucket Management**: Auto-create bucket if missing

### Usage Examples

```typescript
import { S3Service } from './common/services/s3.service';

@Injectable()
export class FilesService {
  constructor(private s3Service: S3Service) {}

  // Upload file
  async uploadFile(file: Express.Multer.File, tenantId: string) {
    const { key, url } = await this.s3Service.uploadFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      tenantId
    );

    return { key, url };
  }

  // Download file
  async downloadFile(key: string) {
    return this.s3Service.downloadFile(key);
  }

  // Get signed URL
  async getFileUrl(key: string) {
    return this.s3Service.getSignedUrl(key, 3600); // Valid for 1 hour
  }

  // Delete file
  async deleteFile(key: string) {
    await this.s3Service.deleteFile(key);
  }

  // Bulk delete
  async deleteFiles(keys: string[]) {
    await this.s3Service.deleteFiles(keys);
  }
}
```

## Environment Configuration

### Redis

```bash
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

### S3/MinIO

```bash
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=fileflow-files
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
S3_USE_SSL=false
```

## Integration with Other Services

Both services are available globally through the `CommonModule`:

```typescript
import { Module } from '@nestjs/common';
import { CommonModule } from './common/common.module';

@Module({
  imports: [CommonModule],
  // ... S3Service and RedisService are now available
})
export class MyModule {}
```

## Testing

### Redis Connection Test

```typescript
// In any service
async testRedis() {
  await this.redisService.set('test', 'hello');
  const value = await this.redisService.get('test');
  console.log(value); // 'hello'
}
```

### S3 Connection Test

```typescript
// In any service
async testS3() {
  await this.s3Service.ensureBucketExists();
  console.log('S3 bucket ready');
}
```

## Best Practices

### Redis

1. **Use TTL**: Always set expiration on cached data
2. **Namespace keys**: Use prefixes like `user:123`, `session:abc`
3. **Rate limiting**: Implement on API endpoints and user actions
4. **Cleanup**: Regularly delete old keys

### S3

1. **Tenant isolation**: Store files under `${tenantId}/${filename}`
2. **Signed URLs**: Use for downloads instead of public URLs
3. **Bulk operations**: Use `deleteFiles` for multiple deletions
4. **Error handling**: Wrap S3 calls in try-catch
5. **Lifecycle policies**: Configure automatic deletion of old files

## Monitoring

### Redis

Check connection and memory usage:

```bash
redis-cli INFO memory
redis-cli PING
```

### S3/MinIO

Access MinIO console:
- URL: http://localhost:9001
- Credentials: minioadmin / minioadmin
