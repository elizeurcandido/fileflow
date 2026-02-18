import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import Stripe from 'stripe';
import { addDays, addMonths, addYears, differenceInDays } from 'date-fns';

@Injectable()
export class BillingService {
    public stripe: Stripe;
    

    constructor(private readonly prisma: PrismaService) {
        const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
        if (!stripeSecretKey) {
            throw new Error('STRIPE_SECRET_KEY is required');
        }

        this.stripe = new Stripe(stripeSecretKey, {
            apiVersion: '2023-10-16',
        });
    }

    private async getStripeSubscriptionItemId(stripeSubscriptionId: string): Promise<string> {
        const stripeSubscription = await this.stripe.subscriptions.retrieve(stripeSubscriptionId);
        const item = stripeSubscription.items.data?.[0];

        if (!item) {
            throw new BadRequestException('Assinatura Stripe sem item de preÃ§o vÃ¡lido');
        }

        return item.id;
    }

    /**
     * Criar assinatura
     */
    async createSubscription(
        teamId: string,
        planId: string,
        billingPeriod: 'MONTHLY' | 'YEARLY',
        paymentMethodId: string,
    ) {
        const team = await this.prisma.team.findUnique({ where: { id: teamId }, include: { owner: true } });
        const plan = await this.prisma.plan.findUnique({ where: { id: planId } });

        if (!team || !plan) {
            throw new BadRequestException('Team ou plano nÃ£o encontrado');
        }

        // Criar ou obter customer no Stripe
        let stripeCustomerId = team.stripeCustomerId;

        if (!stripeCustomerId) {
            const customer = await this.stripe.customers.create({
                email: team.owner.email,
                name: team.name,
                metadata: { teamId: team.id },
            });
            stripeCustomerId = customer.id;

            await this.prisma.team.update({
                where: { id: teamId },
                data: { stripeCustomerId },
            });
        }

        // Anexar mÃ©todo de pagamento
        await this.stripe.paymentMethods.attach(paymentMethodId, {
            customer: stripeCustomerId,
        });

        await this.stripe.customers.update(stripeCustomerId, {
            invoice_settings: {
                default_payment_method: paymentMethodId,
            },
        });

        // Criar subscription no Stripe
        if (!plan.stripePriceId) {
            throw new BadRequestException('Plan does not have a Stripe price configured');
        }

        const stripeSubscription = await this.stripe.subscriptions.create({
            customer: stripeCustomerId,
            items: [{ price: plan.stripePriceId }],
            metadata: { teamId, planId },
        });

        // Criar no banco
        const periodEnd = billingPeriod === 'YEARLY'
            ? addYears(new Date(), 1)
            : addMonths(new Date(), 1);

        const subscription = await this.prisma.subscription.create({
            data: {
                teamId,
                planId,
                status: 'ACTIVE',
                currentPeriodStart: new Date(),
                currentPeriodEnd: periodEnd,
                stripeCustomerId,
                stripeSubscriptionId: stripeSubscription.id,
                stripePriceId: plan.stripePriceId,
            },
        });

        return subscription;
    }

    /**
     * Upgrade imediato com proration
     */
    async upgradeSubscription(subscriptionId: string, newPlanId: string) {
        const subscription = await this.prisma.subscription.findUnique({
            where: { id: subscriptionId },
            include: { plan: true, team: true },
        });

        const newPlan = await this.prisma.plan.findUnique({
            where: { id: newPlanId },
        });

        if (!subscription || !newPlan) {
            throw new BadRequestException('Assinatura ou plano nÃ£o encontrado');
        }

        // Calcular proration
        const daysRemaining = differenceInDays(subscription.currentPeriodEnd, new Date());
        const currentDailyRate = Number(subscription.plan.price) / 30;
        const newDailyRate = Number(newPlan.price) / 30;
        const proratedAmount = (newDailyRate - currentDailyRate) * daysRemaining;

        // Atualizar no Stripe
        if (proratedAmount > 0) {
            // Cobrar diferenÃ§a imediatamente
            if (!subscription.stripeCustomerId) {
                throw new BadRequestException('Subscription does not have Stripe customer ID');
            }

            await this.stripe.invoiceItems.create({
                customer: subscription.stripeCustomerId,
                amount: Math.round(proratedAmount * 100),
                currency: 'brl',
                description: `ProraÃ§Ã£o: ${daysRemaining} dias restantes`,
            });

            await this.stripe.invoices.create({
                customer: subscription.stripeCustomerId,
                auto_advance: true,
                collection_method: 'charge_automatically',
                description: `Upgrade para ${newPlan.name}`,
                metadata: {
                    type: 'upgrade_proration',
                    subscriptionId,
                },
            });
        }

        // Atualizar subscription no Stripe
        if (!subscription.stripeSubscriptionId || !newPlan.stripePriceId) {
            throw new BadRequestException('Invalid subscription or plan configuration');
        }

        const subscriptionItemId = await this.getStripeSubscriptionItemId(subscription.stripeSubscriptionId);
        await this.stripe.subscriptions.update(subscription.stripeSubscriptionId, {
            items: [{
                id: subscriptionItemId,
                price: newPlan.stripePriceId,
            }],
            proration_behavior: 'create_prorations',
        });

        // Atualizar no banco
        await this.prisma.subscription.update({
            where: { id: subscriptionId },
            data: {
                planId: newPlanId,
                stripePriceId: newPlan.stripePriceId,
            },
        });

        return { success: true, proratedAmount };
    }

    /**
     * Downgrade no final do perÃ­odo
     */
    async downgradeSubscription(subscriptionId: string, newPlanId: string) {
        const subscription = await this.prisma.subscription.findUnique({
            where: { id: subscriptionId },
        });

        if (!subscription) {
            throw new BadRequestException('Assinatura nÃ£o encontrada');
        }

        // Agendar mudanÃ§a para o final do perÃ­odo
        await this.prisma.subscription.update({
            where: { id: subscriptionId },
            data: {
                pendingPlanId: newPlanId,
                pendingChangeAt: subscription.currentPeriodEnd,
            },
        });

        return {
            success: true,
            message: `Downgrade agendado para ${subscription.currentPeriodEnd.toLocaleDateString()}`,
        };
    }

    /**
     * Aplicar downgrades pendentes (cron)
     */
    async applyPendingDowngrades() {
        const now = new Date();

        const pendingSubs = await this.prisma.subscription.findMany({
            where: {
                pendingPlanId: { not: null },
                pendingChangeAt: { lte: now },
            },
            include: { plan: true },
        });
        for (const sub of pendingSubs) {
            const newPlan = await this.prisma.plan.findUnique({
                where: { id: sub.pendingPlanId || undefined },
            });

            if (!newPlan || !sub.stripeSubscriptionId || !newPlan.stripePriceId) {
                continue;
            }

            // Atualizar no Stripe
            const subscriptionItemId = await this.getStripeSubscriptionItemId(sub.stripeSubscriptionId);
            await this.stripe.subscriptions.update(sub.stripeSubscriptionId, {
                items: [{
                    id: subscriptionItemId,
                    price: newPlan.stripePriceId,
                }],
            });

            // Atualizar no banco
            await this.prisma.subscription.update({
                where: { id: sub.id },
                data: {
                    planId: newPlan.id,
                    stripePriceId: newPlan.stripePriceId,
                    pendingPlanId: null,
                    pendingChangeAt: null,
                },
            });
        }
    }

    /**
     * Cancelar assinatura
     */
    async cancelSubscription(subscriptionId: string, immediately: boolean = false) {
        const subscription = await this.prisma.subscription.findUnique({
            where: { id: subscriptionId },
        });

        if (!subscription) {
            throw new BadRequestException('Assinatura nÃ£o encontrada');
        }

        if (immediately) {
            // Cancelar imediatamente no Stripe
            if (subscription.stripeSubscriptionId) {
                await this.stripe.subscriptions.cancel(subscription.stripeSubscriptionId);
            }

            // Atualizar status
            await this.prisma.subscription.update({
                where: { id: subscriptionId },
                data: {
                    status: 'CANCELED',
                    canceledAt: new Date(),
                },
            });
        } else {
            // Cancelar no final do perÃ­odo
            if (subscription.stripeSubscriptionId) {
                await this.stripe.subscriptions.update(subscription.stripeSubscriptionId, {
                    cancel_at_period_end: true,
                });
            }

            await this.prisma.subscription.update({
                where: { id: subscriptionId },
                data: { canceledAt: new Date() },
            });
        }

        return { success: true };
    }

    /**
     * Obter detalhes da assinatura
     */
    async getSubscription(teamId: string) {
        return this.prisma.subscription.findUnique({
            where: { teamId },
            include: {
                plan: true,
            },
        });
    }

    /**
     * Listar faturas
     */
    async listInvoices(teamId: string, limit: number = 12) {
        const team = await this.prisma.team.findUnique({
            where: { id: teamId },
        });

        if (!team || !team.stripeCustomerId) {
            return [];
        }

        const invoices = await this.stripe.invoices.list({
            customer: team.stripeCustomerId,
            limit,
        });

        return invoices.data.map(inv => ({
            id: inv.id,
            amount: inv.amount_paid / 100,
            currency: inv.currency,
            status: inv.status,
            paidAt: inv.status_transitions.paid_at
                ? new Date(inv.status_transitions.paid_at * 1000)
                : null,
            invoiceUrl: inv.hosted_invoice_url,
            receiptUrl: inv.invoice_pdf,
            description: inv.description,
        }));
    }
}

