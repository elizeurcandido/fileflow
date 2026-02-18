import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { S3, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

@Injectable()
export class EncryptionService {
    private algorithm = 'aes-256-gcm';
    private key: Buffer;
    private s3: S3;

    constructor() {
        // Chave de criptografia (deve ser 32 bytes para AES-256)
        const keyHex = process.env.ENCRYPTION_KEY;
        if (!keyHex || keyHex.length !== 64) {
            throw new Error('ENCRYPTION_KEY must be a 64-character hex string (32 bytes)');
        }
        this.key = Buffer.from(keyHex, 'hex');

        const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
        const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
        if (!accessKeyId || !secretAccessKey) {
            throw new Error('AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are required');
        }

        // Cliente S3
        this.s3 = new S3({
            region: process.env.AWS_REGION || 'us-east-1',
            credentials: {
                accessKeyId,
                secretAccessKey,
            },
        } as any);

        console.log('🔐 Encryption service initialized (AES-256-GCM)');
    }

    /**
     * Criptografar dados
     */
    encrypt(buffer: Buffer): {
        encrypted: Buffer;
        iv: string;
        authTag: string;
    } {
        // Gerar IV aleatório (16 bytes para GCM)
        const iv = crypto.randomBytes(16);

        // Criar cipher
        const cipher = crypto.createCipheriv(this.algorithm, this.key, iv) as crypto.CipherGCM;

        // Criptografar
        const encrypted = Buffer.concat([
            cipher.update(buffer),
            cipher.final(),
        ]);

        // Obter authentication tag (para integridade)
        const authTag = cipher.getAuthTag();

        return {
            encrypted,
            iv: iv.toString('hex'),
            authTag: authTag.toString('hex'),
        };
    }

    /**
     * Descriptografar dados
     */
    decrypt(
        encrypted: Buffer,
        ivHex: string,
        authTagHex: string,
    ): Buffer {
        const iv = Buffer.from(ivHex, 'hex');
        const authTag = Buffer.from(authTagHex, 'hex');

        // Criar decipher
        const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv) as crypto.DecipherGCM;
        decipher.setAuthTag(authTag);

        // Descriptografar
        return Buffer.concat([
            decipher.update(encrypted),
            decipher.final(),
        ]);
    }

    /**
     * Upload criptografado para S3
     */
    async uploadEncrypted(
        bucket: string,
        key: string,
        buffer: Buffer,
        metadata?: Record<string, string>,
    ): Promise<{
        success: boolean;
        iv: string;
        authTag: string;
        etag: string;
    }> {
        // Criptografar o arquivo
        const { encrypted, iv, authTag } = this.encrypt(buffer);

        // Upload para S3 com SSE (dupla criptografia)
        const command = new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: encrypted,
            ServerSideEncryption: 'AES256', // S3 também criptografa
            Metadata: {
                ...metadata,
                'x-encryption-iv': iv,
                'x-encryption-auth-tag': authTag,
                'x-encryption-algorithm': this.algorithm,
            },
        });

        const response = await this.s3.send(command);

        return {
            success: true,
            iv,
            authTag,
            etag: response.ETag || 'unknown',
        };
    }

    /**
     * Download descriptografado do S3
     */
    async downloadDecrypted(
        bucket: string,
        key: string,
    ): Promise<Buffer> {
        // Download do S3
        const command = new GetObjectCommand({
            Bucket: bucket,
            Key: key,
        });

        const response = await this.s3.send(command);

        // Ler o body
        if (!response.Body) {
            throw new Error('Arquivo vazio ou não encontrado');
        }

        const encrypted = await response.Body.transformToByteArray();

        // Obter IV e AuthTag dos metadados
        const iv = response.Metadata?.['x-encryption-iv'];
        const authTag = response.Metadata?.['x-encryption-auth-tag'];

        if (!iv || !authTag) {
            throw new Error('Arquivo sem metadados de criptografia');
        }

        // Descriptografar
        return this.decrypt(Buffer.from(encrypted), iv, authTag);
    }

    /**
     * Gerar chave de criptografia aleatória
     */
    static generateKey(): string {
        return crypto.randomBytes(32).toString('hex');
    }

    /**
     * Verificar integridade do arquivo
     */
    verifyIntegrity(
        buffer: Buffer,
        expectedHash: string,
    ): boolean {
        const actualHash = crypto
            .createHash('sha256')
            .update(buffer)
            .digest('hex');

        return actualHash === expectedHash;
    }
}
