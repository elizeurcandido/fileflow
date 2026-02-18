import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { subDays, startOfDay, endOfDay, format } from 'date-fns';

@Injectable()
export class AdminAnalyticsService {
    constructor(private readonly prisma: PrismaService) {}

    /**
     * Dashboard overview - principais métricas
     */
    async getDashboardOverview() {
        const now = new Date();
        const thirtyDaysAgo = subDays(now, 30);

        const [
            totalUsers,
            totalTeams,
            activeSubscriptions,
            totalRevenue,
            monthlyRevenue,
            totalJobs,
            jobsToday,
            storageUsed,
        ] = await Promise.all([
            // Total de usuários
            this.prisma.user.count(),

            // Total de equipes
            this.prisma.team.count(),

            // Assinaturas ativas
            this.prisma.subscription.count({
                where: {
                    status: { in: ['ACTIVE', 'TRIALING'] },
                },
            }),

            // Receita total (lifetime)
            this.prisma.payment.aggregate({
                where: { status: 'COMPLETED' },
                _sum: { amount: true },
            }),

            // Receita últimos 30 dias
            this.prisma.payment.aggregate({
                where: {
                    status: 'COMPLETED',
                    paidAt: { gte: thirtyDaysAgo },
                },
                _sum: { amount: true },
            }),

            // Total de jobs
            this.prisma.job.count(),

            // Jobs hoje
            this.prisma.job.count({
                where: {
                    queuedAt: {
                        gte: startOfDay(now),
                        lt: endOfDay(now),
                    },
                },
            }),

            // Storage usado (soma de todos arquivos)
            this.prisma.file.aggregate({
                where: { deletedAt: null },
                _sum: { size: true },
            }),
        ]);

        return {
            users: {
                total: totalUsers,
                growth: await this.calculateGrowth('user', 30),
            },
            teams: {
                total: totalTeams,
                growth: await this.calculateGrowth('team', 30),
            },
            subscriptions: {
                active: activeSubscriptions,
                growth: await this.calculateGrowth('subscription', 30),
            },
            revenue: {
                total: Number(totalRevenue._sum.amount || 0),
                monthly: Number(monthlyRevenue._sum.amount || 0),
                growth: await this.calculateRevenueGrowth(30),
            },
            jobs: {
                total: totalJobs,
                today: jobsToday,
                successRate: await this.calculateSuccessRate(),
            },
            storage: {
                used: Number(storageUsed._sum.size || 0),
                usedGB: Number(storageUsed._sum.size || 0) / (1024 ** 3),
            },
        };
    }

    /**
     * Receita por período
     */
    async getRevenueMetrics(days: number = 30) {
        const startDate = subDays(new Date(), days);

        // Receita diária
        const dailyRevenue = await this.prisma.$queryRaw<any[]>`
      SELECT 
        DATE(paid_at) as date,
        SUM(amount) as revenue,
        COUNT(*) as transactions
      FROM payments
      WHERE status = 'COMPLETED'
        AND paid_at >= ${startDate}
      GROUP BY DATE(paid_at)
      ORDER BY date ASC
    `;

        // Receita por plano
        const revenueByPlan = await this.prisma.$queryRaw<any[]>`
      SELECT 
        p.name as plan_name,
        COUNT(DISTINCT s.id) as subscriptions,
        SUM(pay.amount) as revenue
      FROM subscriptions s
      JOIN plans p ON s.plan_id = p.id
      LEFT JOIN payments pay ON pay.subscription_id = s.id
        AND pay.status = 'COMPLETED'
      WHERE s.status IN ('ACTIVE', 'TRIALING')
      GROUP BY p.name
      ORDER BY revenue DESC
    `;

        // MRR (Monthly Recurring Revenue)
        const mrr = await this.prisma.$queryRaw<any[]>`
      SELECT 
        p.name as plan_name,
        COUNT(*) as subscribers,
        SUM(p.price) as mrr
      FROM subscriptions s
      JOIN plans p ON s.plan_id = p.id
      WHERE s.status = 'ACTIVE'
      GROUP BY p.name, p.price
    `;

        return {
            daily: dailyRevenue.map(d => ({
                date: format(new Date(d.date), 'yyyy-MM-dd'),
                revenue: Number(d.revenue),
                transactions: Number(d.transactions),
            })),
            byPlan: revenueByPlan.map(r => ({
                plan: r.plan_name,
                subscriptions: Number(r.subscriptions),
                revenue: Number(r.revenue || 0),
            })),
            mrr: mrr.reduce((sum, r) => sum + Number(r.mrr), 0),
        };
    }

    /**
     * Estatísticas de usuários
     */
    async getUserStatistics() {
        // Usuários por plano
        const usersByPlan = await this.prisma.$queryRaw<any[]>`
      SELECT 
        p.name as plan_name,
        COUNT(DISTINCT t.owner_id) as users,
        COUNT(DISTINCT t.id) as teams
      FROM teams t
      JOIN subscriptions s ON s.team_id = t.id
      JOIN plans p ON s.plan_id = p.id
      WHERE s.status IN ('ACTIVE', 'TRIALING')
      GROUP BY p.name
      ORDER BY users DESC
    `;

        // Novos usuários por dia (últimos 30 dias)
        const thirtyDaysAgo = subDays(new Date(), 30);
        const newUsersByDay = await this.prisma.$queryRaw<any[]>`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as new_users
      FROM users
      WHERE created_at >= ${thirtyDaysAgo}
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `;

        // Usuários ativos (com jobs nos últimos 7 dias)
        const sevenDaysAgo = subDays(new Date(), 7);
        const activeUsers = await this.prisma.user.count({
            where: {
                jobs: {
                    some: {
                        queuedAt: { gte: sevenDaysAgo },
                    },
                },
            },
        });

        return {
            byPlan: usersByPlan.map(u => ({
                plan: u.plan_name,
                users: Number(u.users),
                teams: Number(u.teams),
            })),
            newUsers: newUsersByDay.map(u => ({
                date: format(new Date(u.date), 'yyyy-MM-dd'),
                count: Number(u.new_users),
            })),
            activeUsers,
        };
    }

    /**
     * Jobs por tipo
     */
    async getJobsStatistics(days: number = 30) {
        const startDate = subDays(new Date(), days);

        // Jobs por tipo
        const jobsByType = await this.prisma.job.groupBy({
            by: ['type'],
            where: {
                queuedAt: { gte: startDate },
            },
            _count: true,
        });

        // Jobs por status
        const jobsByStatus = await this.prisma.job.groupBy({
            by: ['status'],
            where: {
                queuedAt: { gte: startDate },
            },
            _count: true,
        });

        // Tempo médio de processamento por tipo
        const avgProcessingTime = await this.prisma.$queryRaw<any[]>`
      SELECT 
        type,
        AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_seconds,
        COUNT(*) as total_jobs
      FROM jobs
      WHERE status = 'COMPLETED'
        AND queued_at >= ${startDate}
        AND started_at IS NOT NULL
        AND completed_at IS NOT NULL
      GROUP BY type
      ORDER BY total_jobs DESC
    `;

        return {
            byType: jobsByType.map(j => ({
                type: j.type,
                count: j._count,
            })),
            byStatus: jobsByStatus.map(j => ({
                status: j.status,
                count: j._count,
            })),
            avgProcessingTime: avgProcessingTime.map(j => ({
                type: j.type,
                avgSeconds: Number(j.avg_seconds || 0),
                totalJobs: Number(j.total_jobs),
            })),
        };
    }

    /**
     * Taxa de conversão (FREE -> PRO/BUSINESS)
     */
    async getConversionMetrics() {
        // Total de trials iniciados
        const totalTrials = await this.prisma.subscription.count({
            where: {
                trialEndsAt: { not: null },
            },
        });

        // Trials convertidos para pago
        const convertedTrials = await this.prisma.subscription.count({
            where: {
                trialEndsAt: { not: null },
                status: 'ACTIVE',
            },
        });

        // Upgrades de FREE para PRO/BUSINESS
        const upgrades = await this.prisma.$queryRaw<any[]>`
      SELECT 
        COUNT(*) as total_upgrades
      FROM audit_logs
      WHERE action = 'SUBSCRIPTION_UPGRADED'
        AND created_at >= ${subDays(new Date(), 30)}
    `;

        // Downgrades
        const downgrades = await this.prisma.$queryRaw<any[]>`
      SELECT 
        COUNT(*) as total_downgrades
      FROM subscriptions
      WHERE pending_plan_id IS NOT NULL
    `;

        // Churn (cancelamentos)
        const churn = await this.prisma.subscription.count({
            where: {
                status: 'CANCELED',
                canceledAt: { gte: subDays(new Date(), 30) },
            },
        });

        return {
            trials: {
                total: totalTrials,
                converted: convertedTrials,
                conversionRate: totalTrials > 0 ? (convertedTrials / totalTrials) * 100 : 0,
            },
            upgrades: Number(upgrades[0]?.total_upgrades || 0),
            downgrades: Number(downgrades[0]?.total_downgrades || 0),
            churn,
        };
    }

    /**
     * Uso por plano
     */
    async getUsageByPlan(days: number = 30) {
        const startDate = subDays(new Date(), days);

        const usageByPlan = await this.prisma.$queryRaw<any[]>`
      SELECT 
        p.name as plan_name,
        COUNT(DISTINCT j.team_id) as active_teams,
        COUNT(j.id) as total_jobs,
        SUM(f.size) as total_bytes,
        AVG(EXTRACT(EPOCH FROM (j.completed_at - j.started_at))) as avg_processing_time
      FROM jobs j
      JOIN teams t ON j.team_id = t.id
      JOIN subscriptions s ON s.team_id = t.id
      JOIN plans p ON s.plan_id = p.id
      LEFT JOIN files f ON f.id = j.output_file_id
      WHERE j.queued_at >= ${startDate}
        AND s.status IN ('ACTIVE', 'TRIALING')
      GROUP BY p.name
      ORDER BY total_jobs DESC
    `;

        return usageByPlan.map(u => ({
            plan: u.plan_name,
            activeTeams: Number(u.active_teams),
            totalJobs: Number(u.total_jobs),
            totalGB: Number(u.total_bytes || 0) / (1024 ** 3),
            avgProcessingTime: Number(u.avg_processing_time || 0),
        }));
    }

    /**
     * Métricas de sistema (CPU, memória, etc)
     */
    async getSystemMetrics() {
        const os = require('os');

        return {
            cpu: {
                cores: os.cpus().length,
                model: os.cpus()[0]?.model || 'Unknown',
                usage: os.loadavg(), // [1min, 5min, 15min]
            },
            memory: {
                total: os.totalmem(),
                free: os.freemem(),
                used: os.totalmem() - os.freemem(),
                usagePercent: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100,
            },
            uptime: os.uptime(),
        };
    }

    /**
     * Helpers privados
     */
    private async calculateGrowth(entity: 'user' | 'team' | 'subscription', days: number): Promise<number> {
        const now = new Date();
        const startDate = subDays(now, days);
        const midDate = subDays(now, days / 2);

        let currentCount = 0;
        let previousCount = 0;

        if (entity === 'user') {
            currentCount = await this.prisma.user.count({
                where: { createdAt: { gte: midDate } },
            });
            previousCount = await this.prisma.user.count({
                where: {
                    createdAt: {
                        gte: startDate,
                        lt: midDate,
                    },
                },
            });
        } else if (entity === 'team') {
            currentCount = await this.prisma.team.count({
                where: { createdAt: { gte: midDate } },
            });
            previousCount = await this.prisma.team.count({
                where: {
                    createdAt: {
                        gte: startDate,
                        lt: midDate,
                    },
                },
            });
        } else {
            currentCount = await this.prisma.subscription.count({
                where: {
                    createdAt: { gte: midDate },
                    status: { in: ['ACTIVE', 'TRIALING'] },
                },
            });
            previousCount = await this.prisma.subscription.count({
                where: {
                    createdAt: {
                        gte: startDate,
                        lt: midDate,
                    },
                    status: { in: ['ACTIVE', 'TRIALING'] },
                },
            });
        }

        if (previousCount === 0) return 100;
        return ((currentCount - previousCount) / previousCount) * 100;
    }

    private async calculateRevenueGrowth(days: number): Promise<number> {
        const now = new Date();
        const midDate = subDays(now, days / 2);
        const startDate = subDays(now, days);

        const currentRevenue = await this.prisma.payment.aggregate({
            where: {
                status: 'COMPLETED',
                paidAt: { gte: midDate },
            },
            _sum: { amount: true },
        });

        const previousRevenue = await this.prisma.payment.aggregate({
            where: {
                status: 'COMPLETED',
                paidAt: {
                    gte: startDate,
                    lt: midDate,
                },
            },
            _sum: { amount: true },
        });

        const current = Number(currentRevenue._sum.amount || 0);
        const previous = Number(previousRevenue._sum.amount || 0);

        if (previous === 0) return 100;
        return ((current - previous) / previous) * 100;
    }

    private async calculateSuccessRate(): Promise<number> {
        const [completed, failed] = await Promise.all([
            this.prisma.job.count({ where: { status: 'COMPLETED' } }),
            this.prisma.job.count({ where: { status: 'FAILED' } }),
        ]);

        const total = completed + failed;
        if (total === 0) return 100;
        return (completed / total) * 100;
    }
}


