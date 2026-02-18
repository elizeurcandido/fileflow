/**
 * Worker Utilities - Error Handling, Retry Logic, Logging
 */

import { Job } from 'bull';

export class WorkerUtils {
    /**
     * Retry logic para jobs falhados
     */
    static async retryJob(job: Job, maxRetries: number = 3): Promise<boolean> {
        const retries = (job.data.retries || 0) + 1;

        if (retries <= maxRetries) {
            // Requeue job com backoff exponencial
            const delayMs = Math.min(1000 * Math.pow(2, retries - 1), 60000); // Max 1 minuto
            await job.queue.add(job.name, { ...job.data, retries }, { delay: delayMs });
            console.log(`[Retry] Job ${job.id} requeued after ${delayMs}ms (attempt ${retries}/${maxRetries})`);
            return true;
        }

        console.log(`[Retry] Job ${job.id} exceeded max retries (${maxRetries})`);
        return false;
    }

    /**
     * Log estruturado para workers
     */
    static log(processor: string, level: 'info' | 'warn' | 'error', message: string, data?: any) {
        const timestamp = new Date().toISOString();
        const prefix = `[${timestamp}] [${processor}] [${level.toUpperCase()}]`;

        if (level === 'error') {
            console.error(prefix, message, data);
        } else if (level === 'warn') {
            console.warn(prefix, message, data);
        } else {
            console.log(prefix, message, data);
        }
    }

    /**
     * Validar arquivo antes de processar
     */
    static validateFile(fileSize: number, maxSizeBytes: number = 104857600): { valid: boolean; error?: string } {
        if (fileSize > maxSizeBytes) {
            return {
                valid: false,
                error: `File size (${WorkerUtils.formatBytes(fileSize)}) exceeds maximum (${WorkerUtils.formatBytes(maxSizeBytes)})`
            };
        }

        if (fileSize === 0) {
            return {
                valid: false,
                error: 'File is empty'
            };
        }

        return { valid: true };
    }

    /**
     * Formatar bytes para leitura humana
     */
    static formatBytes(bytes: number, decimals: number = 2): string {
        if (bytes === 0) return '0 Bytes';

        const k = 1024;
        const dm = decimals < 0 ? 0 : decimals;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    }

    /**
     * Cleanup de arquivos temporários
     */
    static async cleanupTempFiles(...filePaths: string[]): Promise<void> {
        const fs = await import('fs').then(m => m.promises);

        for (const filePath of filePaths) {
            try {
                await fs.unlink(filePath);
            } catch (error: any) {
                if (error.code !== 'ENOENT') {
                    console.warn(`Failed to cleanup temp file ${filePath}:`, error);
                }
            }
        }
    }

    /**
     * Calcular MD5 hash de um arquivo
     */
    static calculateMd5Hash(buffer: Buffer): string {
        const crypto = require('crypto');
        return crypto.createHash('md5').update(buffer).digest('hex');
    }

    /**
     * Gerar nome único para arquivo de saída
     */
    static generateOutputFilename(originalName: string, suffix: string): string {
        const timestamp = Date.now();
        const baseNameWithoutExt = originalName.replace(/\.[^.]+$/, '');
        const extension = originalName.match(/\.[^.]+$/) || ['.pdf'];

        return `${baseNameWithoutExt}_${suffix}_${timestamp}${extension[0]}`;
    }
}
