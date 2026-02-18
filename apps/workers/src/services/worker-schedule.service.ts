/**
 * Scheduled Tasks para o Worker Service
 * Executa tarefas periódicas como cleanup, manutençao, etc
 */

import { Injectable, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from './prisma.service';

@Injectable()
export class WorkerScheduleService implements OnModuleInit {
    constructor(
        @InjectQueue('cleanup')
        private cleanupQueue: Queue,
        @InjectQueue('pdf-processing')
        private pdfQueue: Queue,
        private prisma: PrismaService,
    ) { }

    onModuleInit() {
        console.log('[ScheduleService] Initialized scheduled tasks');
    }

    /**
     * Cleanup de arquivos expirados - A cada hora
     */
    @Cron(CronExpression.EVERY_HOUR)
    async handleHourlyCleanup() {
        try {
            console.log('[Schedule] Running hourly cleanup job...');
            await this.cleanupQueue.add(
                'delete-temp-files',
                {},
                { priority: 10 }
            );
        } catch (error) {
            console.error('[Schedule] Error scheduling cleanup:', error);
        }
    }

    /**
     * Cleanup de jobs falhados - Uma vez ao dia
     */
    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async handleDailyJobCleanup() {
        try {
            console.log('[Schedule] Running daily failed jobs cleanup...');
            await this.cleanupQueue.add(
                'cleanup-failed-jobs',
                {},
                { priority: 5 }
            );
        } catch (error) {
            console.error('[Schedule] Error scheduling job cleanup:', error);
        }
    }

    /**
     * Cleanup de arquivos órfãos - A cada 2 dias
     */
    @Cron('0 0 */2 * * *') // A cada 2 dias à meia-noite
    async handleOrphanedFilesCleanup() {
        try {
            console.log('[Schedule] Running orphaned files cleanup...');
            await this.cleanupQueue.add(
                'cleanup-orphaned-files',
                {},
                { priority: 5 }
            );
        } catch (error) {
            console.error('[Schedule] Error scheduling orphaned files cleanup:', error);
        }
    }

    /**
     * Monitorar e relançar jobs travados - A cada 10 minutos
     */
    @Cron('*/10 * * * *') // A cada 10 minutos
    async handleStuckJobsMonitoring() {
        try {
            console.log('[Schedule] Checking for stuck jobs...');

            // Buscar jobs em "PROCESSING" há mais de 1 hora
            const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

            const stuckJobs = await this.prisma.job.findMany({
                where: {
                    status: 'PROCESSING',
                    startedAt: {
                        lte: oneHourAgo
                    }
                },
                take: 10
            });

            console.log(`[Schedule] Found ${stuckJobs.length} potentially stuck jobs`);

            // Marcar como falhados e criar novo job para retry
            for (const stuckJob of stuckJobs) {
                try {
                    await this.prisma.job.update({
                        where: { id: stuckJob.id },
                        data: {
                            status: 'FAILED',
                            error: 'Job timeout - processing exceeded 1 hour',
                            completedAt: new Date()
                        }
                    });

                    console.log(`[Schedule] Marked job ${stuckJob.id} as failed due to timeout`);
                } catch (error) {
                    console.error(`[Schedule] Error updating stuck job ${stuckJob.id}:`, error);
                }
            }
        } catch (error) {
            console.error('[Schedule] Error in stuck jobs monitoring:', error);
        }
    }

    /**
     * Relatório de saúde do worker - A cada 30 minutos
     */
    @Cron('*/30 * * * *') // A cada 30 minutos
    async handleHealthReport() {
        try {
            const stats = await this.getWorkerStats();
            console.log('[Schedule] Worker Health Report:', stats);

            // Alertar se queue está muito grande
            if (stats.pendingJobs > 1000) {
                console.warn('[Schedule] ⚠️ WARNING: Too many pending jobs:', stats.pendingJobs);
            }

            // Alertar se taxa de falha é alta
            if (stats.failureRate > 10) {
                console.warn('[Schedule] ⚠️ WARNING: High failure rate:', stats.failureRate + '%');
            }
        } catch (error) {
            console.error('[Schedule] Error in health report:', error);
        }
    }

    /**
     * Obter estatísticas do worker
     */
    async getWorkerStats() {
        const [
            totalJobs,
            completedJobs,
            failedJobs,
            processingJobs,
            pendingJobs
        ] = await Promise.all([
            this.prisma.job.count(),
            this.prisma.job.count({ where: { status: 'COMPLETED' } }),
            this.prisma.job.count({ where: { status: 'FAILED' } }),
            this.prisma.job.count({ where: { status: 'PROCESSING' } }),
            this.prisma.job.count({ where: { status: 'PENDING' } }),
        ]);

        const queueCounts = await Promise.all([
            this.pdfQueue.count(),
            this.cleanupQueue.count(),
        ]);

        const failureRate = totalJobs > 0 ? (failedJobs / totalJobs) * 100 : 0;

        return {
            totalJobs,
            completedJobs,
            failedJobs,
            processingJobs,
            pendingJobs,
            failureRate: Math.round(failureRate * 100) / 100,
            queueSize: queueCounts.reduce((a, b) => a + b, 0),
            timestamp: new Date().toISOString()
        };
    }
}
