import { Injectable, OnModuleDestroy, ForbiddenException } from '@nestjs/common';
import { ApiLog } from '@fileflow/database';
import { PrismaService } from '../prisma/prisma.service';

interface LogRequestDto {
    apiKeyId: string;
    teamId: string;
    endpoint: string;
    method: string;
    statusCode: number;
    responseTimeMs: number;
    ipAddress?: string;
    userAgent?: string;
    requestBodySize?: number;
    responseBodySize?: number;
    errorMessage?: string;
}

export interface DailyUsageStats {
    date: string;
    total_requests: number;
    successful_requests: number;
    failed_requests: number;
    rate_limited_requests: number;
    avg_response_time_ms: number;
    total_bandwidth_bytes: number;
}

interface DailyUsageStatsRow {
    date: string;
    total_requests: bigint | number;
    successful_requests: bigint | number;
    failed_requests: bigint | number;
    rate_limited_requests: bigint | number;
    avg_response_time_ms: number | null;
    total_bandwidth_bytes: bigint | number | null;
}

@Injectable()
export class ApiLoggingService implements OnModuleDestroy {
    private logBuffer: LogRequestDto[] = [];
    private flushInterval: NodeJS.Timeout;
    constructor(private readonly prisma: PrismaService) {
        this.flushInterval = setInterval(() => this.flushLogs(), 10000);
    }

    /**
     * Log de requisição (buffered)
     */
    async logRequest(data: LogRequestDto): Promise<void> {
        this.logBuffer.push({
            ...data,
            ipAddress: data.ipAddress ?? undefined, // Prisma prefers undefined over null for optional fields sometimes, but nullable is fine
            userAgent: data.userAgent ?? undefined,
            requestBodySize: data.requestBodySize ?? 0,
            responseBodySize: data.responseBodySize ?? 0,
            errorMessage: data.errorMessage ?? undefined,
        });

        if (this.logBuffer.length >= 100) {
            await this.flushLogs();
        }
    }

    /**
     * Flush logs para banco (batch insert)
     */
    private async flushLogs(): Promise<void> {
        if (this.logBuffer.length === 0) return;

        const logs = [...this.logBuffer];
        this.logBuffer = [];

        try {
            await this.prisma.apiLog.createMany({
                data: logs,
            });
        } catch (error) {
            console.error('Erro ao salvar logs de API:', error);
            // Re-adicionar ao buffer para retry
            this.logBuffer.push(...logs);
        }
    }

    /**
     * Obter estatísticas de uso
     */
    async getUsageStats(
        apiKeyId: string,
        days: number = 7,
        teamId?: string,
    ): Promise<DailyUsageStats[]> {
        // Validação de ownership se teamId fornecido
        if (teamId) {
            const key = await this.prisma.apiKey.findFirst({
                where: { id: apiKeyId, teamId, isActive: true }
            });

            if (!key) {
                throw new ForbiddenException('API Key não encontrada ou não pertence ao tenant');
            }
        }

        // Assumindo que existe uma VIEW ou tabela materializada "api_usage_daily"
        try {
            const results = await this.prisma.$queryRaw<DailyUsageStatsRow[]>`
          SELECT 
            date,
            total_requests,
            successful_requests,
            failed_requests,
            rate_limited_requests,
            avg_response_time_ms,
            total_bandwidth_bytes
          FROM api_usage_daily
          WHERE api_key_id = ${apiKeyId}
            AND date >= CURRENT_DATE - (${days} * INTERVAL '1 day')
          ORDER BY date DESC
          `;
            return results.map((row) => ({
                date: String(row.date),
                total_requests: Number(row.total_requests),
                successful_requests: Number(row.successful_requests),
                failed_requests: Number(row.failed_requests),
                rate_limited_requests: Number(row.rate_limited_requests),
                avg_response_time_ms: Number(row.avg_response_time_ms || 0),
                total_bandwidth_bytes: Number(row.total_bandwidth_bytes || 0),
            }));
        } catch (e) {
            console.warn('Erro ao buscar estatísticas de uso (view pode não existir)', e);
            return [];
        }
    }

    /**
     * Obter logs recentes
     */
    async getRecentLogs(teamId: string, limit: number = 100): Promise<ApiLog[]> {
        return this.prisma.apiLog.findMany({
            where: { teamId },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Cleanup de logs antigos (>30 dias)
     */
    async cleanupOldLogs(): Promise<void> {
        // Using deleteMany with standard Prisma filtering
        const dateThreshold = new Date();
        dateThreshold.setDate(dateThreshold.getDate() - 30);

        await this.prisma.apiLog.deleteMany({
            where: {
                createdAt: {
                    lt: dateThreshold
                }
            }
        });
    }

    async onModuleDestroy() {
        clearInterval(this.flushInterval);
        await this.flushLogs(); // Flush final antes de desligar
    }
}


