import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { S3, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { subDays } from 'date-fns';

@Injectable()
export class AutoDeletionService {
    private s3: S3;

    constructor(private readonly prisma: PrismaService) {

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

        console.log('ðŸ—‘ï¸  Auto-deletion service initialized');
    }

    /**
     * Deletar arquivos expirados (cron - a cada hora)
     */
    @Cron(CronExpression.EVERY_HOUR)
    async deleteExpiredFiles() {
        const now = new Date();

        console.log('ðŸ” Checking for expired files...');

        const expiredFiles = await this.prisma.file.findMany({
            where: {
                expiresAt: { lt: now },
                deletedAt: null,
            },
            include: {
                team: true,
            },
        });

        if (expiredFiles.length === 0) {
            console.log('   No expired files found');
            return;
        }

        console.log(`ðŸ—‘ï¸  Found ${expiredFiles.length} expired files to delete`);

        let deletedCount = 0;
        let failedCount = 0;

        for (const file of expiredFiles) {
            try {
                // Deletar do S3
                await this.s3.send(
                    new DeleteObjectCommand({
                        Bucket: file.s3Bucket,
                        Key: file.s3Key,
                    }),
                );

                // Soft delete no banco (manter registro por 30 dias)
                await this.prisma.file.update({
                    where: { id: file.id },
                    data: { deletedAt: now },
                });

                deletedCount++;
                console.log(`   âœ“ Deleted: ${file.filename} (Team: ${file.team.name})`);
            } catch (error) {
                failedCount++;
                console.error(`   âœ— Failed to delete ${file.filename}:`, error.message);
            }
        }

        console.log(`âœ… Deletion complete: ${deletedCount} deleted, ${failedCount} failed`);
    }

    /**
     * Deletar permanentemente registros antigos (cron - diariamente Ã s 2h)
     */
    @Cron(CronExpression.EVERY_DAY_AT_2AM)
    async permanentlyDeleteOldFiles() {
        const thirtyDaysAgo = subDays(new Date(), 30);

        console.log('ðŸ” Checking for old deleted files (30+ days)...');

        const oldDeletedFiles = await this.prisma.file.findMany({
            where: {
                deletedAt: {
                    not: null,
                    lt: thirtyDaysAgo,
                },
            },
        });

        if (oldDeletedFiles.length === 0) {
            console.log('   No old files to permanently delete');
            return;
        }

        console.log(`ðŸ’€ Permanently deleting ${oldDeletedFiles.length} old files from database`);

        // Deletar em batch
        const result = await this.prisma.file.deleteMany({
            where: {
                deletedAt: {
                    not: null,
                    lt: thirtyDaysAgo,
                },
            },
        });

        console.log(`âœ… ${result.count} file records permanently deleted`);
    }

    /**
     * Limpar jobs falhos antigos (cron - semanalmente)
     */
    @Cron(CronExpression.EVERY_WEEK)
    async cleanupOldFailedJobs() {
        const thirtyDaysAgo = subDays(new Date(), 30);

        console.log('ðŸ” Cleaning up old failed jobs...');

        const result = await this.prisma.job.deleteMany({
            where: {
                status: 'FAILED',
                failedAt: {
                    lt: thirtyDaysAgo,
                },
            },
        });

        console.log(`âœ… ${result.count} old failed jobs deleted`);
    }

    /**
     * Limpar logs de API antigos (cron - mensalmente)
     */
    @Cron(CronExpression.EVERY_1ST_DAY_OF_MONTH_AT_MIDNIGHT)
    async cleanupOldApiLogs() {
        const ninetyDaysAgo = subDays(new Date(), 90);

        console.log('ðŸ” Cleaning up old API logs (90+ days)...');

        const result = await this.prisma.apiLog.deleteMany({
            where: {
                createdAt: {
                    lt: ninetyDaysAgo,
                },
            },
        });

        console.log(`âœ… ${result.count} old API logs deleted`);
    }

    /**
     * Deletar arquivo manualmente
     */
    async deleteFile(fileId: string): Promise<{ success: boolean; message: string }> {
        const file = await this.prisma.file.findUnique({
            where: { id: fileId },
        });

        if (!file) {
            return { success: false, message: 'Arquivo nÃ£o encontrado' };
        }

        if (file.deletedAt) {
            return { success: false, message: 'Arquivo jÃ¡ foi deletado' };
        }

        try {
            // Deletar do S3
            await this.s3.send(
                new DeleteObjectCommand({
                    Bucket: file.s3Bucket,
                    Key: file.s3Key,
                }),
            );

            // Soft delete
            await this.prisma.file.update({
                where: { id: fileId },
                data: { deletedAt: new Date() },
            });

            return { success: true, message: 'Arquivo deletado com sucesso' };
        } catch (error) {
            console.error('Error deleting file:', error);
            return { success: false, message: `Erro ao deletar: ${error.message}` };
        }
    }

    /**
     * Obter estatÃ­sticas de limpeza
     */
    async getCleanupStats() {
        const now = new Date();
        const thirtyDaysAgo = subDays(now, 30);

        const [expiringCount, deletedCount, oldDeletedCount] = await Promise.all([
            this.prisma.file.count({
                where: {
                    expiresAt: { lt: now },
                    deletedAt: null,
                },
            }),
            this.prisma.file.count({
                where: {
                    deletedAt: { not: null },
                },
            }),
            this.prisma.file.count({
                where: {
                    deletedAt: {
                        not: null,
                        lt: thirtyDaysAgo,
                    },
                },
            }),
        ]);

        return {
            expiringNow: expiringCount,
            softDeleted: deletedCount,
            readyForPermanentDeletion: oldDeletedCount,
        };
    }
}



