import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
    DeleteObjectsCommand,
    HeadObjectCommand,
    HeadBucketCommand,
    CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { nanoid } from 'nanoid';
import { Readable } from 'stream';

@Injectable()
export class S3Service implements OnModuleInit {
    private s3: S3Client;
    private bucket: string;
    private readonly logger = new Logger(S3Service.name);
    private bucketReadyPromise?: Promise<void>;

    constructor(private configService: ConfigService) {
        this.s3 = new S3Client({
            endpoint: this.configService.get('S3_ENDPOINT') || undefined,
            credentials: {
                accessKeyId: this.configService.get('S3_ACCESS_KEY_ID') || '',
                secretAccessKey: this.configService.get('S3_SECRET_ACCESS_KEY') || '',
            },
            forcePathStyle: true, // Required for MinIO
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

        const err = error as { code?: string; statusCode?: number; name?: string; $metadata?: { httpStatusCode?: number } };
        return err.code === 'NoSuchBucket'
            || err.name === 'NoSuchBucket'
            || err.name === 'NotFound'
            || err.statusCode === 404
            || err.$metadata?.httpStatusCode === 404;
    }

    private async toBuffer(body: unknown): Promise<Buffer> {
        if (!body) return Buffer.alloc(0);
        if (Buffer.isBuffer(body)) return body;
        if (body instanceof Uint8Array) return Buffer.from(body);

        const stream = body as AsyncIterable<Uint8Array | Buffer>;
        if (typeof stream[Symbol.asyncIterator] === 'function') {
            const chunks: Buffer[] = [];
            for await (const chunk of stream) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            }
            return Buffer.concat(chunks);
        }

        throw new Error('Unsupported S3 object body type');
    }

    /**
     * Upload a file to S3
     */
    async uploadFile(
        file: Buffer | Readable,
        originalName: string,
        mimeType: string,
        teamId: string,
    ): Promise<{ key: string; url: string }> {
        const ext = originalName.split('.').pop();
        const key = `${teamId}/${nanoid()}.${ext}`;

        await this.ensureBucketReady();

        try {
            await this.s3.send(new PutObjectCommand({
                Bucket: this.bucket,
                Key: key,
                Body: file,
                ContentType: mimeType,
            }));
        } catch (error) {
            if (!this.isNoSuchBucketError(error)) {
                throw error;
            }

            this.logger.warn(
                `Bucket "${this.bucket}" not found during upload. Recreating bucket and retrying once.`,
            );

            this.bucketReadyPromise = this.ensureBucketExists();
            await this.bucketReadyPromise;

            await this.s3.send(new PutObjectCommand({
                Bucket: this.bucket,
                Key: key,
                Body: file,
                ContentType: mimeType,
            }));
        }

        const url = await this.getSignedUrl(key);

        return { key, url };
    }

    /**
     * Get a signed URL for downloading a file
     */
    async getSignedUrl(key: string, expiresIn: number = 3600): Promise<string> {
        return getSignedUrl(this.s3, new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }), { expiresIn });
    }

    /**
     * Delete a file from S3
     */
    async deleteFile(key: string): Promise<void> {
        await this.s3.send(new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }));
    }

    /**
     * Delete multiple files from S3
     */
    async deleteFiles(keys: string[]): Promise<void> {
        if (keys.length === 0) return;

        await this.s3.send(new DeleteObjectsCommand({
            Bucket: this.bucket,
            Delete: {
                Objects: keys.map((key) => ({ Key: key })),
            },
        }));
    }

    /**
     * Get file metadata
     */
    async getFileMetadata(key: string) {
        return this.s3.send(new HeadObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }));
    }

    /**
     * Download file as buffer
     */
    async downloadFile(key: string): Promise<Buffer> {
        const result = await this.s3.send(new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }));
        return this.toBuffer(result.Body);
    }

    /**
     * Get download stream
     */
    async getDownloadStream(key: string): Promise<Readable> {
        const result = await this.s3.send(new GetObjectCommand({
            Bucket: this.bucket,
            Key: key,
        }));
        return result.Body as Readable;
    }

    /**
     * Check if bucket exists, create if not
     */
    async ensureBucketExists(): Promise<void> {
        try {
            await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
        } catch (error) {
            if (this.isNoSuchBucketError(error)) {
                await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
                this.logger.log(`Created S3 bucket: ${this.bucket}`);
            } else {
                throw error;
            }
        }
    }
}
