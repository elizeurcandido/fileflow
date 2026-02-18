import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobType as PrismaJobType } from '@prisma/client';
import { PLAN_LIMITS } from '@fileflow/config';

export interface DailyUsage {
    date: Date;
    filesUploaded: number;
    totalSize: number;
    ocrJobs: number;
    totalJobs: number;
    apiRequests: number;
}

@Injectable()
export class UsageService {
    constructor(private prisma: PrismaService) { }

    async trackUsage(
        teamId: string,
        jobId: string,
        eventType: string,
        fileSize: number,
        creditsCost: number = 0,
    ) {
        return this.prisma.usageEvent.create({
            data: {
                teamId,
                jobId,
                eventType,
                fileSize,
                creditsCost,
                timestamp: new Date(),
            },
        });
    }

    async getUsageStats(teamId: string, startDate?: Date, endDate?: Date) {
        const where: any = {
            teamId,
        };

        if (startDate || endDate) {
            where.timestamp = {};
            if (startDate) where.timestamp.gte = startDate;
            if (endDate) where.timestamp.lte = endDate;
        }

        const events = await this.prisma.usageEvent.findMany({
            where,
            include: {
                job: true,
            },
            orderBy: {
                timestamp: 'desc',
            },
        });

        // Calculate stats
        const totalJobs = events.length;
        const totalSize = events.reduce((acc, curr) => acc + Number(curr.fileSize), 0);
        const totalCredits = events.reduce((acc, curr) => acc + curr.creditsCost, 0);

        // Job type distribution
        // Map Prisma JobType to frontend expectation if needed or just count
        // schema.prisma: PDF_MERGE, PDF_SPLIT, PDF_COMPRESS, PDF_TO_IMAGE, IMAGE_TO_PDF, PDF_TO_WORD, OCR, ...
        // Legacy code used PDF_OCR likely.

        const typeStats: Record<string, number> = {};

        events.forEach(event => {
            const type = event.job?.type || 'UNKNOWN';
            typeStats[type] = (typeStats[type] || 0) + 1;
        });

        return {
            totalJobs,
            totalSize,
            totalCredits,
            typeStats,
            recentEvents: events.slice(0, 10).map(e => ({
                id: e.id,
                type: e.job?.type,
                fileSize: Number(e.fileSize),
                cost: e.creditsCost,
                date: e.timestamp,
                status: e.job?.status,
            })),
        };
    }

    /**
     * Obter uso diário
     */
    async getDailyUsage(
        teamId: string,
        date: Date = new Date(),
    ): Promise<DailyUsage> {
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);

        const events = await this.prisma.usageEvent.findMany({
            where: {
                teamId,
                timestamp: {
                    gte: startOfDay,
                    lte: endOfDay,
                },
            },
            include: {
                job: true,
            },
        });

        const filesUploaded = events.filter(e => e.eventType === 'FILE_UPLOAD').length;
        const totalSize = events
            .filter(e => e.eventType === 'FILE_UPLOAD')
            .reduce((sum, e) => sum + Number(e.fileSize || 0), 0);
        // Map Prisma JobType to legacy expected string or use Prisma enum
        // If frontend expects 'PDF_OCR', we might need to map 'OCR' to 'PDF_OCR' or update frontend/types.
        // Assuming we update here to match Prisma enum 'OCR'.
        const ocrJobs = events.filter(e => e.job?.type === PrismaJobType.OCR).length;
        const totalJobs = events.filter(e => e.eventType === 'JOB_CREATED').length;
        const apiRequests = events.filter(e => e.eventType === 'API_REQUEST').length;

        return {
            date,
            filesUploaded,
            totalSize,
            ocrJobs,
            totalJobs,
            apiRequests,
        };
    }

    /**
     * Verificar se está dentro da quota
     */
    async checkQuota(
        teamId: string,
        plan: 'FREE' | 'PRO' | 'BUSINESS',
        action: 'upload' | 'ocr' | 'api',
    ): Promise<{ allowed: boolean; message?: string; current?: number; limit?: number }> {
        const limits = PLAN_LIMITS[plan];
        const usage = await this.getDailyUsage(teamId);

        // Verificar limite mensal de arquivos (convertido para diário aproximado)
        if (action === 'upload') {
            // Para planos com limite, usar aproximação diária (limite mensal / 30)
            if (limits.filesPerMonth !== 'unlimited') {
                const dailyLimit = Math.floor(limits.filesPerMonth / 30);
                if (usage.filesUploaded >= dailyLimit) {
                    return {
                        allowed: false,
                        message: `Limite diário aproximado de ${dailyLimit} arquivos atingido`,
                        current: usage.filesUploaded,
                        limit: dailyLimit,
                    };
                }
            }
        }

        // OCR está disponível para todos os planos, mas com limites de arquivo diferentes
        // A verificação de tamanho de arquivo já é feita em outro lugar

        // Verificar acesso à API
        if (action === 'api') {
            if (!limits.apiAccess) {
                return {
                    allowed: false,
                    message: 'Acesso à API não disponível no plano FREE. Faça upgrade.',
                };
            }
            // Rate limiting específico é tratado por middleware separado
        }

        return { allowed: true };
    }

    /**
     * Obter histórico de uso
     */
    async getUsageHistory(
        teamId: string,
        days: number = 7,
    ): Promise<DailyUsage[]> {
        const history: DailyUsage[] = [];
        const today = new Date();

        for (let i = 0; i < days; i++) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);

            const usage = await this.getDailyUsage(teamId, date);
            history.push(usage);
        }

        return history.reverse();
    }

    /**
     * Obter estatísticas mensais
     */
    async getMonthlyStats(
        teamId: string,
        month?: Date,
    ): Promise<{
        filesUploaded: number;
        totalSize: number;
        totalJobs: number;
        ocrJobs: number;
    }> {
        const targetMonth = month || new Date();
        const startOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
        const endOfMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0, 23, 59, 59);

        const events = await this.prisma.usageEvent.findMany({
            where: {
                teamId,
                timestamp: {
                    gte: startOfMonth,
                    lte: endOfMonth,
                },
            },
            include: {
                job: true, // Needed for jobType check
            }
        });

        return {
            filesUploaded: events.filter(e => e.eventType === 'FILE_UPLOAD').length,
            totalSize: events
                .filter(e => e.eventType === 'FILE_UPLOAD')
                .reduce((sum, e) => sum + Number(e.fileSize || 0), 0),
            totalJobs: events.filter(e => e.eventType === 'JOB_CREATED').length,
            ocrJobs: events.filter(e => e.job?.type === PrismaJobType.OCR).length,
        };
    }
}

