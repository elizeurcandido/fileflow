import { Injectable } from '@nestjs/common';
import { S3, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class SignedUrlService {
    private s3: S3;
    private defaultExpiration = 3600; // 1 hora

    constructor() {
        const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
        if (!accessKeyId || !secretAccessKey) {
            throw new Error('AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are required');
        }

        this.s3 = new S3({
            region: process.env.AWS_REGION || 'us-east-1',
            credentials: {
                accessKeyId,
                secretAccessKey,
            },
        } as any);

        console.log('🔗 Signed URL service initialized');
    }

    /**
     * Gerar URL assinada para download
     */
    async generateDownloadUrl(
        bucket: string,
        key: string,
        expiresIn: number = this.defaultExpiration,
        filename?: string,
    ): Promise<string> {
        const command = new GetObjectCommand({
            Bucket: bucket,
            Key: key,
            ResponseContentDisposition: filename
                ? `attachment; filename="${filename}"`
                : undefined,
        });

        const url = await getSignedUrl(this.s3, command, { expiresIn });

        return url;
    }

    /**
     * Gerar múltiplas URLs (para downloads em batch)
     */
    async generateMultipleUrls(
        files: Array<{
            bucket: string;
            key: string;
            filename?: string;
        }>,
        expiresIn: number = this.defaultExpiration,
    ): Promise<Array<{
        key: string;
        filename: string;
        url: string;
        expiresAt: Date;
    }>> {
        const promises = files.map(async (file) => {
            const url = await this.generateDownloadUrl(
                file.bucket,
                file.key,
                expiresIn,
                file.filename,
            );

            return {
                key: file.key,
                filename: file.filename || file.key,
                url,
                expiresAt: new Date(Date.now() + expiresIn * 1000),
            };
        });

        return Promise.all(promises);
    }

    /**
     * Verificar se URL ainda é válida
     */
    isUrlValid(url: string): boolean {
        try {
            const urlObj = new URL(url);
            const expires = urlObj.searchParams.get('X-Amz-Expires');
            const date = urlObj.searchParams.get('X-Amz-Date');

            if (!expires || !date) {
                return false;
            }

            // Parsear data ISO8601
            const year = parseInt(date.substring(0, 4));
            const month = parseInt(date.substring(4, 6)) - 1;
            const day = parseInt(date.substring(6, 8));
            const hour = parseInt(date.substring(9, 11));
            const minute = parseInt(date.substring(11, 13));
            const second = parseInt(date.substring(13, 15));

            const signedDate = new Date(Date.UTC(year, month, day, hour, minute, second));
            const expirationDate = new Date(signedDate.getTime() + parseInt(expires) * 1000);

            return expirationDate > new Date();
        } catch (error) {
            return false;
        }
    }

    /**
     * Obter tempo restante de validade (em segundos)
     */
    getRemainingTime(url: string): number {
        try {
            const urlObj = new URL(url);
            const expires = urlObj.searchParams.get('X-Amz-Expires');
            const date = urlObj.searchParams.get('X-Amz-Date');

            if (!expires || !date) {
                return 0;
            }

            const year = parseInt(date.substring(0, 4));
            const month = parseInt(date.substring(4, 6)) - 1;
            const day = parseInt(date.substring(6, 8));
            const hour = parseInt(date.substring(9, 11));
            const minute = parseInt(date.substring(11, 13));
            const second = parseInt(date.substring(13, 15));

            const signedDate = new Date(Date.UTC(year, month, day, hour, minute, second));
            const expirationDate = new Date(signedDate.getTime() + parseInt(expires) * 1000);

            const remaining = Math.floor((expirationDate.getTime() - Date.now()) / 1000);

            return Math.max(0, remaining);
        } catch {
            return 0;
        }
    }

    /**
     * Gerar URL com tempo de expiração customizado baseado no plano
     */
    async generateUrlForPlan(
        bucket: string,
        key: string,
        planSlug: string,
        filename?: string,
    ): Promise<{ url: string; expiresAt: Date }> {
        const expirationTimes = {
            free: 1800, // 30 minutos
            pro: 7200, // 2 horas
            business: 86400, // 24 horas
        };

        const expiresIn = expirationTimes[planSlug] || this.defaultExpiration;

        const url = await this.generateDownloadUrl(bucket, key, expiresIn, filename);

        return {
            url,
            expiresAt: new Date(Date.now() + expiresIn * 1000),
        };
    }
}
