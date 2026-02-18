import { Module, Global } from '@nestjs/common';
import { S3Service } from './services/s3.service';
import { RedisService } from './services/redis.service';

@Global()
@Module({
    providers: [S3Service, RedisService],
    exports: [S3Service, RedisService],
})
export class CommonModule { }
