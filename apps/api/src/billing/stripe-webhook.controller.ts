import { Controller, Post, Req, Headers, RawBodyRequest, BadRequestException } from '@nestjs/common';
import { Request } from 'express';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { BillingService } from './billing.service';
import { CreditsService } from './credits.service';
import { SubscriptionGuardService } from './subscription-guard.service';
import { EmailService } from '../email/email.service';

@Controller('webhooks')
export class StripeWebhookController {
    public stripe: Stripe;
    
    private readonly webhookSecret: string;

    constructor(
        private billingService: BillingService,
        private creditsService: CreditsService,
        private subscriptionGuard: SubscriptionGuardService,
        private emailService: EmailService,
        private readonly prisma: PrismaService,
    ) {
        const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
        const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
        if (!stripeSecretKey) {
            throw new Error('STRIPE_SECRET_KEY is required');
        }
        if (!stripeWebhookSecret) {
            throw new Error('STRIPE_WEBHOOK_SECRET is required');
        }

        this.webhookSecret = stripeWebhookSecret;
        this.stripe = new Stripe(stripeSecretKey, {
            apiVersion: '2023-10-16',
        });
    }

    @Post('stripe')
    async handleStripeWebhook(
        @Req() req: RawBodyRequest<Request>,
        @Headers('stripe-signature') signature: string,
    ) {
        if (!signature) {
            throw new BadRequestException('Missing stripe-signature header');
        }

        let event: Stripe.Event;

        try {
            event = this.stripe.webhooks.constructEvent(
                req.rawBody || Buffer.from(''),
                signature,
                this.webhookSecret,
            );
        } catch (err) {
            console.error('âš ï¸  Webhook signature verification failed:', err.message);
            throw new BadRequestException(`Webhook Error: ${err.message}`);
        }

        console.log(`âœ… Webhook received: ${event.type}`);

        // Processar evento
        try {
            switch (event.type) {
                case 'customer.subscription.created':
                    await this.handleSubscriptionCreated(event.data.object as Stripe.Subscription);
                    break;

                case 'customer.subscription.updated':
                    await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
                    break;

                case 'customer.subscription.deleted':
                    await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
                    break;

                case 'invoice.paid':
                    await this.handleInvoicePaid(event.data.object as Stripe.Invoice);
                    break;

                case 'invoice.payment_failed':
                    await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
                    break;

                case 'payment_intent.succeeded':
                    await this.handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
                    break;

                case 'payment_intent.payment_failed':
                    await this.handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
                    break;

                default:
                    console.log(`Unhandled event type: ${event.type}`);
            }
        } catch (error) {
            console.error(`Error processing webhook ${event.type}:`, error);
            // NÃ£o lanÃ§ar erro para nÃ£o fazer Stripe retry desnecessariamente
        }

        return { received: true };
    }

    /**
     * Assinatura criada
     */
    private async handleSubscriptionCreated(subscription: Stripe.Subscription) {
        console.log('ðŸ“ Subscription created:', subscription.id);

        const teamId = subscription.metadata.teamId;

        if (!teamId) {
            console.warn('No teamId in subscription metadata');
            return;
        }

        // Atualizar subscription no banco
        await this.prisma.subscription.updateMany({
            where: { teamId },
            data: {
                stripeSubscriptionId: subscription.id,
                status: 'ACTIVE',
            },
        });
    }

    /**
     * Assinatura atualizada
     */
    private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
        console.log('ðŸ”„ Subscription updated:', subscription.id);

        const sub = await this.prisma.subscription.findFirst({
            where: { stripeSubscriptionId: subscription.id },
        });

        if (!sub) {
            console.warn('Subscription not found in database');
            return;
        }

        // Atualizar status
        let status: any = 'ACTIVE';
        if (subscription.status === 'past_due') status = 'PAST_DUE';
        if (subscription.status === 'canceled') status = 'CANCELED';
        if (subscription.status === 'trialing') status = 'TRIALING';

        await this.prisma.subscription.update({
            where: { id: sub.id },
            data: {
                status,
                currentPeriodStart: new Date(subscription.current_period_start * 1000),
                currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            },
        });
    }

    /**
     * Assinatura deletada
     */
    private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
        console.log('âŒ Subscription deleted:', subscription.id);

        await this.prisma.subscription.updateMany({
            where: { stripeSubscriptionId: subscription.id },
            data: {
                status: 'CANCELED',
                canceledAt: new Date(),
            },
        });
    }

    /**
     * Fatura paga
     */
    private async handleInvoicePaid(invoice: Stripe.Invoice) {
        console.log('ðŸ’° Invoice paid:', invoice.id);

        const sub = await this.prisma.subscription.findFirst({
            where: { stripeSubscriptionId: invoice.subscription as string },
        });

        if (!sub) {
            console.warn('Subscription not found');
            return;
        }

        // Registrar pagamento
        await this.prisma.payment.create({
            data: {
                subscriptionId: sub.id,
                amount: invoice.amount_paid / 100,
                currency: invoice.currency.toUpperCase(),
                status: 'COMPLETED',
                provider: 'stripe',
                stripeInvoiceId: invoice.id,
                providerPaymentId: invoice.payment_intent as string,
                invoiceUrl: invoice.hosted_invoice_url,
                receiptUrl: invoice.invoice_pdf,
                paidAt: invoice.status_transitions?.paid_at ? new Date(invoice.status_transitions.paid_at * 1000) : new Date(),
            },
        });

        // Se estava em PAST_DUE, reativar
        if (sub.status === 'PAST_DUE') {
            await this.prisma.subscription.update({
                where: { id: sub.id },
                data: { status: 'ACTIVE' },
            });

            await this.subscriptionGuard.reactivateAccount(sub.teamId);
        }

        // Enviar email de confirmaÃ§Ã£o
        await this.emailService.sendPaymentConfirmedEmail(sub.teamId, invoice.amount_paid / 100);
    }

    /**
     * Falha no pagamento
     */
    private async handlePaymentFailed(invoice: Stripe.Invoice) {
        console.log('âš ï¸  Payment failed:', invoice.id);

        const sub = await this.prisma.subscription.findFirst({
            where: { stripeSubscriptionId: invoice.subscription as string },
        });

        if (!sub) return;

        // Marcar como PAST_DUE
        await this.prisma.subscription.update({
            where: { id: sub.id },
            data: { status: 'PAST_DUE' },
        });

        // Registrar tentativa de pagamento falha
        await this.prisma.payment.create({
            data: {
                subscriptionId: sub.id,
                amount: invoice.amount_due / 100,
                currency: invoice.currency.toUpperCase(),
                status: 'FAILED',
                provider: 'stripe',
                stripeInvoiceId: invoice.id,
            },
        });

        // Enviar email de aviso
        await this.emailService.sendPaymentFailedEmail(sub.teamId);
    }

    /**
     * Payment intent succeeded (para compras avulsas de crÃ©ditos)
     */
    private async handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
        console.log('âœ… Payment succeeded:', paymentIntent.id);

        // Verificar se Ã© compra de crÃ©ditos
        if (paymentIntent.metadata.type === 'credits_purchase') {
            const teamId = paymentIntent.metadata.teamId;
            const credits = parseInt(paymentIntent.metadata.credits);
            const bonus = parseInt(paymentIntent.metadata.bonus);
            const totalCredits = credits + bonus;

            await this.creditsService.addCredits(
                teamId,
                totalCredits,
                'PURCHASE',
                `Compra de ${credits} crÃ©ditos (+${bonus} bonus)`,
            );

            await this.emailService.sendCreditsAddedEmail(teamId, totalCredits);
        }
    }

    /**
     * Payment intent failed
     */
    private async handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
        console.log('âŒ Payment intent failed:', paymentIntent.id);

        // Log para debugging
        console.error('Payment failure reason:', paymentIntent.last_payment_error?.message);
    }
}

