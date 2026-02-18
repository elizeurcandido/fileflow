import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../common/services/s3.service';
import { JobStatus } from '@fileflow/types';
import { EmailService } from '../email/email.service';

@Injectable()
export class HistoryCleanupService {
    private readonly logger = new Logger(HistoryCleanupService.name);

    constructor(
        private prisma: PrismaService,
        private s3Service: S3Service,
        private emailService: EmailService,
    ) { }

    /**
     * Cleanup de jobs expirados - executa a cada hora
     */
    @Cron('0 * * * *')
    async cleanupExpiredJobs() {
        this.logger.log('Iniciando limpeza de arquivos expirados...');

        const expiredJobs = await this.prisma.job.findMany({
            where: {
                expiresAt: { lt: new Date() },
                status: JobStatus.COMPLETED,
                outputFileId: { not: null },
            },
            include: { outputFile: true },
        });

        let deletedCount = 0;
        let errorCount = 0;

        for (const job of expiredJobs) {
            try {
                if (job.outputFile) {
                    await this.s3Service.deleteFile(job.outputFile.s3Key);
                    await this.prisma.file.delete({ where: { id: job.outputFile.id } });
                }

                await this.prisma.job.update({
                    where: { id: job.id },
                    data: {
                        status: JobStatus.CANCELED,
                        error: 'Expired',
                        outputFileId: null,
                    }
                });

                deletedCount++;
            } catch (error) {
                const message = error instanceof Error ? error.message : 'Unknown error';
                this.logger.error(`Erro ao limpar job ${job.id}: ${message}`);
                errorCount++;
            }
        }

        this.logger.log(`Cleanup concluido: ${deletedCount} arquivos deletados, ${errorCount} erros`);

        return { deletedCount, errorCount };
    }

    /**
     * Notificar usuarios sobre arquivos que expiram em breve
     * Executa todo dia as 9h
     */
    @Cron('0 9 * * *')
    async notifyExpirationSoon() {
        this.logger.log('Verificando arquivos que expiram em breve...');

        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);

        const expiringJobs = await this.prisma.job.findMany({
            where: {
                expiresAt: {
                    lt: tomorrow,
                    gt: new Date(),
                },
                status: JobStatus.COMPLETED,
            },
            include: {
                user: true,
                outputFile: true,
            },
        });

        let notifiedCount = 0;

        for (const job of expiringJobs) {
            try {
                await this.emailService.sendFilesExpiringEmail(
                    job.teamId,
                    '1',
                    1,
                    job.user?.email,
                );

                this.logger.log(
                    `Notificacao enviada para ${job.user?.email ?? 'destinatario do time'} sobre arquivo ${job.outputFile?.originalName ?? 'sem-nome'}`,
                );

                notifiedCount++;
            } catch (error) {
                const message = error instanceof Error ? error.message : 'Unknown error';
                this.logger.error(`Erro ao notificar usuario ${job.userId}: ${message}`);
            }
        }

        this.logger.log(`${notifiedCount} notificacoes de expiracao enviadas`);

        return { notifiedCount };
    }

    /**
     * Limpar jobs falhos muito antigos (>30 dias)
     * Executa todo domingo as 3h
     */
    @Cron('0 3 * * 0')
    async cleanupOldFailedJobs() {
        this.logger.log('Limpando jobs falhos antigos...');
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const result = await this.prisma.job.deleteMany({
            where: {
                status: JobStatus.FAILED,
                queuedAt: { lt: thirtyDaysAgo },
            },
        });

        this.logger.log(`${result.count} jobs falhos antigos deletados`);

        return { deletedCount: result.count };
    }

    /**
     * Limpar jobs orfaos (sem arquivos de entrada/saida)
     */
    async cleanupOrphanJobs() {
        this.logger.log('Procurando jobs orfaos...');

        const orphanJobs = await this.prisma.job.findMany({
            where: {
                status: JobStatus.COMPLETED,
                outputFileId: { not: null },
            },
            include: { outputFile: true }
        });

        let cleanedCount = 0;
        for (const job of orphanJobs) {
            if (!job.outputFile) {
                await this.prisma.job.update({
                    where: { id: job.id },
                    data: {
                        status: JobStatus.CANCELED,
                        error: 'Orphaned',
                        outputFileId: null
                    }
                });
                cleanedCount++;
            }
        }

        this.logger.log(`${cleanedCount} jobs orfaos limpos`);

        return { cleanedCount };
    }
}
