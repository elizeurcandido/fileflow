import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable } from '@nestjs/common';
import { S3Service } from '../services/s3.service';
import { PrismaService } from '../services/prisma.service';
import { JobStatus } from '@fileflow/types';

@Processor('cleanup')
@Injectable()
export class CleanupProcessor {
    constructor(
        private s3Service: S3Service,
        private prisma: PrismaService,
    ) { }

    /**
     * Deletar arquivos expirados
     * Runs a cada hora
     */
    @Process('delete-temp-files')
    async handleDeleteTempFiles(_job: Job) {
        try {
            console.log('[Cleanup] Starting temporary files cleanup...');

            // Buscar arquivos expirados
            const expiredFiles = await this.prisma.file.findMany({
                where: {
                    expiresAt: {
                        lte: new Date()
                    },
                    deletedAt: null,
                },
                take: 100 // Processar em lotes de 100
            });

            console.log(`[Cleanup] Found ${expiredFiles.length} expired files`);

            let deleted = 0;

            for (const file of expiredFiles) {
                try {
                    // Deletar do S3
                    await this.s3Service.deleteFile(file.s3Key);

                    // Deletar do banco
                    await this.prisma.file.delete({
                        where: { id: file.id }
                    });

                    deleted++;
                    console.log(`[Cleanup] Deleted expired file: ${file.originalName}`);
                } catch (error) {
                    console.error(`[Cleanup] Error deleting file ${file.id}:`, error);
                    // Continuar com próximo arquivo
                }
            }

            console.log(`[Cleanup] Cleanup completed. Deleted ${deleted} files`);
            return { deleted, success: true };
        } catch (error) {
            console.error('[Cleanup] Error in delete-temp-files:', error);
            throw error;
        }
    }

    /**
     * Limpar jobs falhados antigos
     * Runs a cada 24 horas
     */
    @Process('cleanup-failed-jobs')
    async handleCleanupFailedJobs(_job: Job) {
        try {
            console.log('[Cleanup] Starting failed jobs cleanup...');

            // Deletar jobs falhados com mais de 30 dias
            const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

            const deleted = await this.prisma.job.deleteMany({
                where: {
                    status: JobStatus.FAILED,
                    queuedAt: {
                        lte: thirtyDaysAgo
                    }
                }
            });

            console.log(`[Cleanup] Cleaned ${deleted.count} old failed jobs`);

            // Também remover jobs completados antigos
            const deletedCompleted = await this.prisma.job.deleteMany({
                where: {
                    status: JobStatus.COMPLETED,
                    completedAt: {
                        lte: thirtyDaysAgo
                    }
                }
            });

            console.log(`[Cleanup] Removed ${deletedCompleted.count} old completed jobs`);

            return { deletedFailed: deleted.count, deletedCompleted: deletedCompleted.count, success: true };
        } catch (error) {
            console.error('[Cleanup] Error in cleanup-failed-jobs:', error);
            throw error;
        }
    }

    /**
     * Cleanup de arquivos órfãos (sem referência em jobs)
     * Runs diariamente
     */
    @Process('cleanup-orphaned-files')
    async handleCleanupOrphanedFiles(_job: Job) {
        try {
            console.log('[Cleanup] Starting orphaned files cleanup...');

            // Arquivos que não estão referenciados em nenhum job e têm mais de 7 dias
            const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

            const orphanedFiles = await this.prisma.file.findMany({
                where: {
                    uploadedAt: {
                        lte: sevenDaysAgo
                    },
                    inputJobs: {
                        none: {}
                    },
                    outputJobs: {
                        none: {}
                    },
                    deletedAt: null,
                },
                take: 50
            });

            console.log(`[Cleanup] Found ${orphanedFiles.length} orphaned files`);

            let deleted = 0;

            for (const file of orphanedFiles) {
                try {
                    await this.s3Service.deleteFile(file.s3Key);
                    await this.prisma.file.delete({
                        where: { id: file.id }
                    });
                    deleted++;
                } catch (error) {
                    console.error(`[Cleanup] Error deleting orphaned file ${file.id}:`, error);
                }
            }

            console.log(`[Cleanup] Deleted ${deleted} orphaned files`);
            return { deleted, success: true };
        } catch (error) {
            console.error('[Cleanup] Error in cleanup-orphaned-files:', error);
            throw error;
        }
    }
}
