import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { addDays } from 'date-fns';
import { BillingService } from './billing.service';
import { EmailService } from '../email/email.service';

@Injectable()
export class TrialService {
    constructor(
        private readonly prisma: PrismaService,

        private billingService: BillingService,
        private emailService: EmailService,
    ) {
    }

    /**
     * Iniciar trial de 3 dias Pro
     */
    async startProTrial(teamId: string) {
        // Verificar se jÃ¡ usou trial
        const existingTrial = await this.prisma.subscription.findFirst({
            where: {
                teamId,
                trialEndsAt: { not: null },
            },
        });

        if (existingTrial) {
            throw new BadRequestException('Trial jÃ¡ utilizado anteriormente');
        }

        // Verificar se jÃ¡ tem assinatura ativa
        const activeSub = await this.prisma.subscription.findFirst({
            where: {
                teamId,
                status: { in: ['ACTIVE', 'TRIALING'] },
            },
        });

        if (activeSub) {
            throw new BadRequestException('JÃ¡ possui uma assinatura ativa');
        }

        // Obter plano PRO
        const proPlan = await this.prisma.plan.findUnique({
            where: { slug: 'pro' },
        });

        if (!proPlan) {
            throw new BadRequestException('Plano PRO nÃ£o encontrado');
        }

        // Criar assinatura em trial
        const trialEnd = addDays(new Date(), 3);

        const subscription = await this.prisma.subscription.create({
            data: {
                teamId,
                planId: proPlan.id,
                status: 'TRIALING',
                currentPeriodStart: new Date(),
                currentPeriodEnd: trialEnd,
                trialEndsAt: trialEnd,
            },
        });

        // Enviar email de boas-vindas
        await this.emailService.sendTrialWelcomeEmail(teamId);

        return {
            success: true,
            subscription,
            trialEndsAt: trialEnd,
        };
    }

    /**
     * Processar trials expirados (cron - roda a cada hora)
     */
    @Cron(CronExpression.EVERY_HOUR)
    async processExpiredTrials() {
        const now = new Date();

        const expiredTrials = await this.prisma.subscription.findMany({
            where: {
                status: 'TRIALING',
                trialEndsAt: { lte: now },
            },
            include: {
                team: true,
            },
        });

        for (const sub of expiredTrials) {
            await this.convertTrialToPaid(sub.id);
        }
    }

    /**
     * Converter trial para pago ou downgrade
     */
    private async convertTrialToPaid(subscriptionId: string) {
        const sub = await this.prisma.subscription.findUnique({
            where: { id: subscriptionId },
            include: { team: true, plan: true },
        });

        if (!sub || !sub.trialEndsAt || new Date() < sub.trialEndsAt) {
            return; // Trial ainda ativo ou sub nÃ£o existe
        }

        // Verificar se tem mÃ©todo de pagamento
        if (sub.team?.stripeCustomerId && sub.plan?.price) {
            try {
                // Tentar cobrar primeira mensalidade
                const paymentIntent = await this.billingService.stripe.paymentIntents.create({
                    customer: sub.team.stripeCustomerId,
                    amount: Math.round(Number(sub.plan.price) * 100),
                    currency: 'brl',
                    description: 'Primeira cobranÃ§a apÃ³s trial',
                    metadata: {
                        subscriptionId: sub.id,
                        teamId: sub.teamId,
                    },
                });

                if (paymentIntent.status === 'succeeded') {
                    // Converter para ACTIVE
                    await this.prisma.subscription.update({
                        where: { id: subscriptionId },
                        data: {
                            status: 'ACTIVE',
                            currentPeriodStart: new Date(),
                            currentPeriodEnd: addDays(new Date(), 30),
                        },
                    });

                    if (sub.teamId) {
                        await this.emailService.sendTrialConvertedEmail(sub.teamId);
                    }
                    return;
                }
            } catch (error) {
                console.error('Erro ao cobrar trial:', error);
            }
        }

        // Se chegou aqui, nÃ£o conseguiu cobrar = downgrade para FREE
        const freePlan = await this.prisma.plan.findUnique({
            where: { slug: 'free' },
        });

        if (!freePlan) {
            throw new Error('Free plan not found');
        }

        await this.prisma.subscription.update({
            where: { id: subscriptionId },
            data: {
                planId: freePlan.id,
                status: 'ACTIVE',
                trialEndsAt: null,
            },
        });

        if (sub.teamId) {
            await this.emailService.sendTrialEndedEmail(sub.teamId);
        }
    }

    /**
     * Enviar avisos de trial expirando (cron - roda diariamente)
     */
    @Cron(CronExpression.EVERY_DAY_AT_9AM)
    async sendTrialExpirationWarnings() {
        // Avisar 1 dia antes do fim
        const tomorrow = addDays(new Date(), 1);

        const expiringSoon = await this.prisma.subscription.findMany({
            where: {
                status: 'TRIALING',
                trialEndsAt: {
                    gte: tomorrow,
                    lt: addDays(tomorrow, 1),
                },
            },
        });

        for (const sub of expiringSoon) {
            await this.emailService.sendTrialExpiringEmail(sub.teamId, 1);
        }
    }

    /**
     * Verificar se pode usar trial
     */
    async canUseTrial(teamId: string): Promise<boolean> {
        const existingTrial = await this.prisma.subscription.findFirst({
            where: {
                teamId,
                trialEndsAt: { not: null },
            },
        });

        return !existingTrial;
    }
}

