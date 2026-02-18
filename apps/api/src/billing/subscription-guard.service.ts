import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { subDays, startOfDay, endOfDay, addDays, differenceInDays } from 'date-fns';
import { EmailService } from '../email/email.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class SubscriptionGuardService {
    constructor(
        private readonly prisma: PrismaService,

        private emailService: EmailService,
        private auditService: AuditService,
    ) {
    }

    /**
     * Verificar assinaturas vencidas e bloquear (cron - roda diariamente)
     */
    @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
    async checkOverdueSubscriptions() {
        const sevenDaysAgo = subDays(new Date(), 7);

        // Buscar assinaturas vencidas hÃ¡ 7 dias
        const overdueSubscriptions = await this.prisma.subscription.findMany({
            where: {
                status: 'PAST_DUE',
                currentPeriodEnd: { lt: sevenDaysAgo },
            },
            include: {
                team: true,
                plan: true,
            },
        });

        console.log(`ðŸ” Encontradas ${overdueSubscriptions.length} assinaturas para bloqueio`);

        for (const sub of overdueSubscriptions) {
            if (!sub.team.isActive) {
                continue; // JÃ¡ bloqueado
            }

            console.log(`ðŸš« Bloqueando equipe: ${sub.team.name} (${sub.team.id})`);

            // Bloquear equipe
            await this.prisma.team.update({
                where: { id: sub.teamId },
                data: { isActive: false },
            });

            // Cancelar jobs pendentes/processando
            const canceledJobs = await this.prisma.job.updateMany({
                where: {
                    teamId: sub.teamId,
                    status: { in: ['PENDING', 'PROCESSING'] },
                },
                data: {
                    status: 'CANCELED',
                    error: 'Conta suspensa por inadimplÃªncia',
                    failedAt: new Date(),
                },
            });

            console.log(`  âœ“ ${canceledJobs.count} jobs cancelados`);

            // Enviar email de suspensÃ£o
            await this.emailService.sendAccountSuspendedEmail(sub.teamId);

            // Audit log
            await this.auditService.log({
                teamId: sub.teamId,
                userId: sub.team.ownerId,
                action: 'ACCOUNT_SUSPENDED',
                resource: 'subscription',
                resourceId: sub.id,
                metadata: {
                    reason: 'payment_overdue_7_days',
                    daysOverdue: 7,
                    planName: sub.plan.name,
                },
            });
        }
    }

    /**
     * Enviar avisos de vencimento (cron - roda diariamente Ã s 9h)
     */
    @Cron(CronExpression.EVERY_DAY_AT_9AM)
    async sendExpirationWarnings() {
        const today = new Date();

        // Avisos: D+1, D+3, D+7 apÃ³s vencimento
        const warningDays = [1, 3, 7];

        for (const days of warningDays) {
            const targetDate = subDays(today, days);

            const subscriptions = await this.prisma.subscription.findMany({
                where: {
                    status: 'PAST_DUE',
                    currentPeriodEnd: {
                        gte: startOfDay(targetDate),
                        lt: endOfDay(targetDate),
                    },
                },
                include: {
                    team: true,
                    plan: true,
                },
            });

            console.log(`ðŸ“§ Enviando ${subscriptions.length} avisos (D+${days})`);

            for (const sub of subscriptions) {
                const daysRemaining = 7 - days;

                await this.emailService.sendPaymentReminderEmail(
                    sub.teamId,
                    days,
                    daysRemaining,
                    Number(sub.plan.price),
                );

                console.log(`  âœ“ Email enviado para ${sub.team.name} (${daysRemaining} dias restantes)`);
            }
        }
    }

    /**
     * Avisar sobre expiraÃ§Ã£o de retenÃ§Ã£o de arquivos
     */
    @Cron(CronExpression.EVERY_DAY_AT_3AM)
    async warnFileExpiration() {
        const threeDaysFromNow = addDays(new Date(), 3);

        // Buscar arquivos que vÃ£o expirar em 3 dias
        const expiringFiles = await this.prisma.file.findMany({
            where: {
                expiresAt: {
                    gte: startOfDay(threeDaysFromNow),
                    lt: endOfDay(threeDaysFromNow),
                },
                deletedAt: null,
            },
            include: {
                team: true,
            },
            distinct: ['teamId'],
        });

        const teamIds = [...new Set(expiringFiles.map(f => f.teamId))];

        for (const teamId of teamIds) {
            // @ts-ignore - count type assertion
            const count = String(expiringFiles.filter((f: any) => f.teamId === teamId).length) as string;
            // @ts-ignore - count type assertion
            await this.emailService.sendFilesExpiringEmail(teamId, count, 3);
        }
    }

    /**
     * Verificar se equipe pode usar recursos
     */
    async canUseResources(teamId: string): Promise<{
        allowed: boolean;
        reason?: string;
    }> {
        const team = await this.prisma.team.findUnique({
            where: { id: teamId },
            include: {
                subscription: {
                    include: { plan: true },
                },
            },
        });

        if (!team) {
            return { allowed: false, reason: 'Equipe nÃ£o encontrada' };
        }

        if (!team.isActive) {
            return {
                allowed: false,
                reason: 'Conta suspensa. Entre em contato com o suporte.',
            };
        }

        if (!team.subscription) {
            return { allowed: false, reason: 'Nenhuma assinatura ativa' };
        }

        if (team.subscription.status === 'CANCELED') {
            return { allowed: false, reason: 'Assinatura cancelada' };
        }

        if (team.subscription.status === 'PAST_DUE') {
            const daysOverdue = differenceInDays(
                new Date(),
                team.subscription.currentPeriodEnd,
            );

            if (daysOverdue < 7) {
                // Ainda pode usar, mas com aviso
                return {
                    allowed: true,
                    reason: `Pagamento atrasado hÃ¡ ${daysOverdue} dias. Atualize para evitar bloqueio.`,
                };
            } else {
                return {
                    allowed: false,
                    reason: 'Conta bloqueada por inadimplÃªncia hÃ¡ 7 dias',
                };
            }
        }

        return { allowed: true };
    }

    /**
     * Reativar conta apÃ³s pagamento
     */
    async reactivateAccount(teamId: string) {
        await this.prisma.team.update({
            where: { id: teamId },
            data: { isActive: true },
        });

        await this.emailService.sendAccountReactivatedEmail(teamId);

        await this.auditService.log({
            teamId,
            userId: null,
            action: 'ACCOUNT_REACTIVATED',
            resource: 'team',
            resourceId: teamId,
        });
    }
}



