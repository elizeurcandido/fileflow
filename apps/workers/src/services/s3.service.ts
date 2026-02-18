import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class S3Service {
    private s3: S3Client;
    private bucket: string;

    constructor(private configService: ConfigService) {
        this.s3 = new S3Client({
            endpoint: this.configService.get('S3_ENDPOINT'),
            credentials: {
                accessKeyId: this.configService.get('S3_ACCESS_KEY') || '',
                secretAccessKey: this.configService.get('S3_SECRET_KEY') || '',
            },
            forcePathStyle: true,
            region: this.configService.get('S3_REGION', 'us-east-1'),
        });
        this.bucket = this.configService.get('S3_BUCKET', 'fileflow-files');
    }

    async uploadFile(
        buffer: Buffer,
        filename: string,
        mimeType: string,
        teamId: string,
    ): Promise<{ key: string; url: string }> {
        const key = `${teamId}/${Date.now()}-${filename}`;

        await this.s3.send(new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: buffer,
            ContentType: mimeType,
        }));

        const url = `${this.configService.get('S3_ENDPOINT')}/${this.bucket}/${key}`;

        return { key, url };
    }

    async downloadFile(key: string): Promise<Buffer> {
        const result = await this.s3.send(new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }));

        const bytes = await result.Body?.transformToByteArray();
        return Buffer.from(bytes || []);
    }

    async deleteFile(key: string): Promise<void> {
        await this.s3.send(new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }));
    }

    async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
        return getSignedUrl(this.s3, new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }), { expiresIn });
    }
}
