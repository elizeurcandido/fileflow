import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';
import { nanoid } from 'nanoid';

@Injectable()
export class S3Service implements OnModuleInit {
    private s3: AWS.S3;
    private bucket: string;
    private readonly logger = new Logger(S3Service.name);
    private bucketReadyPromise?: Promise<void>;

    constructor(private configService: ConfigService) {
        this.s3 = new AWS.S3({
            endpoint: this.configService.get('S3_ENDPOINT') || undefined,
            accessKeyId: this.configService.get('S3_ACCESS_KEY_ID') || '',
            secretAccessKey: this.configService.get('S3_SECRET_ACCESS_KEY') || '',
            s3ForcePathStyle: true, // Required for MinIO
            signatureVersion: 'v4',
            region: this.configService.get('S3_REGION', 'us-east-1'),
        });

        this.bucket = this.configService.get('S3_BUCKET', 'fileflow-files');
    }

    async onModuleInit(): Promise<void> {
        this.bucketReadyPromise = this.ensureBucketExists();
        await this.bucketReadyPromise;
    }

    private async ensureBucketReady(): Promise<void> {
        if (!this.bucketReadyPromise) {
            this.bucketReadyPromise = this.ensureBucketExists();
        }

        await this.bucketReadyPromise;
    }

    private isNoSuchBucketError(error: unknown): boolean {
        if (!error || typeof error !== 'object') return false;

        const err = error as { code?: string; statusCode?: number };
        return err.code === 'NoSuchBucket' || err.statusCode === 404;
    }

    /**
     * Upload a file to S3
     */
    async uploadFile(
        file: Buffer | NodeJS.ReadableStream,
        originalName: string,
        mimeType: string,
        teamId: string,
    ): Promise<{ key: string; url: string }> {
        const ext = originalName.split('.').pop();
        const key = `${teamId}/${nanoid()}.${ext}`;

        await this.ensureBucketReady();

        try {
            await this.s3
                .putObject({
                    Bucket: this.bucket,
                    Key: key,
                    Body: file,
                    ContentType: mimeType,
                })
                .promise();
        } catch (error) {
            if (!this.isNoSuchBucketError(error)) {
                throw error;
            }

            this.logger.warn(
                `Bucket "${this.bucket}" not found during upload. Recreating bucket and retrying once.`,
            );

            this.bucketReadyPromise = this.ensureBucketExists();
            await this.bucketReadyPromise;

            await this.s3
                .putObject({
                    Bucket: this.bucket,
                    Key: key,
                    Body: file,
                    ContentType: mimeType,
                })
                .promise();
        }

        const url = await this.getSignedUrl(key);

        return { key, url };
    }

    /**
     * Get a signed URL for downloading a file
     */
    async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
        return this.s3.getSignedUrlPromise('getObject', {
            Bucket: this.bucket,
            Key: key,
            Expires: expiresIn,
        });
    }

    /**
     * Delete a file from S3
     */
    async deleteFile(key: string): Promise<void> {
        await this.s3
            .deleteObject({
                Bucket: this.bucket,
                Key: key,
            })
            .promise();
    }

    /**
     * Delete multiple files from S3
     */
    async deleteFiles(keys: string[]): Promise<void> {
        if (keys.length === 0) return;

        await this.s3
            .deleteObjects({
                Bucket: this.bucket,
                Delete: {
                    Objects: keys.map((key) => ({ Key: key })),
                },
            })
            .promise();
    }

    /**
     * Get file metadata
     */
    async getFileMetadata(key: string): Promise<AWS.S3.HeadObjectOutput> {
        return this.s3
            .headObject({
                Bucket: this.bucket,
                Key: key,
            })
            .promise();
    }

    /**
     * Download file as buffer
     */
    async downloadFile(key: string): Promise<Buffer> {
        const result = await this.s3
            .getObject({
                Bucket: this.bucket,
                Key: key,
            })
            .promise();

        return result.Body as Buffer;
    }

    /**
     * Get download stream
     */
    getDownloadStream(key: string): NodeJS.ReadableStream {
        return this.s3
            .getObject({
                Bucket: this.bucket,
                Key: key,
            })
            .createReadStream();
    }

    /**
     * Check if bucket exists, create if not
     */
    async ensureBucketExists(): Promise<void> {
        try {
            await this.s3.headBucket({ Bucket: this.bucket }).promise();
        } catch (error) {
            if (this.isNoSuchBucketError(error)) {
                await this.s3.createBucket({ Bucket: this.bucket }).promise();
                this.logger.log(`Created S3 bucket: ${this.bucket}`);
            } else {
                throw error;
            }
        }
    }
}
