import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';

@Injectable()
export class S3Service {
    private s3: AWS.S3;
    private bucket: string;

    constructor(private configService: ConfigService) {
        this.s3 = new AWS.S3({
            endpoint: this.configService.get('S3_ENDPOINT'),
            accessKeyId: this.configService.get('S3_ACCESS_KEY'),
            secretAccessKey: this.configService.get('S3_SECRET_KEY'),
            s3ForcePathStyle: true,
            signatureVersion: 'v4',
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

        await this.s3
            .putObject({
                Bucket: this.bucket,
                Key: key,
                Body: buffer,
                ContentType: mimeType,
            })
            .promise();

        const url = `${this.configService.get('S3_ENDPOINT')}/${this.bucket}/${key}`;

        return { key, url };
    }

    async downloadFile(key: string): Promise<Buffer> {
        const result = await this.s3
            .getObject({
                Bucket: this.bucket,
                Key: key,
            })
            .promise();

        return result.Body as Buffer;
    }

    async deleteFile(key: string): Promise<void> {
        await this.s3
            .deleteObject({
                Bucket: this.bucket,
                Key: key,
            })
            .promise();
    }

    async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
        return this.s3.getSignedUrlPromise('getObject', {
            Bucket: this.bucket,
            Key: key,
            Expires: expiresIn,
        });
    }
}
