import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Billing')
@Controller('billing/checkout')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BillingCheckoutController {
    public stripe: Stripe;
    

    constructor(private readonly prisma: PrismaService) {
        this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
            apiVersion: '2023-10-16',
        });
    }

    @Post('credits')
    @ApiOperation({ summary: 'Cria sessÃ£o Stripe Checkout para compra de crÃ©ditos' })
    async createCreditCheckout(
        @Body() body: { packageId: string },
        @Request() req: any,
    ) {
        const userId = req.user.id;

        // 1. Buscar pacote de crÃ©ditos
        const creditPackage = await this.prisma.creditPackage.findUnique({
            where: { id: body.packageId },
        });

        if (!creditPackage) {
            throw new Error('Pacote de crÃ©ditos nÃ£o encontrado');
        }

        // 2. Buscar team do usuÃ¡rio
        const team = await this.prisma.team.findFirst({
            where: { ownerId: userId },
        });

        if (!team) {
            throw new Error('Team nÃ£o encontrado');
        }

        // 3. Criar sessÃ£o de checkout Stripe
        const session = await this.stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            mode: 'payment',
            customer_email: req.user.email,
            line_items: [
                {
                    price_data: {
                        currency: 'brl',
                        product_data: {
                            name: creditPackage.name,
                            description: `${creditPackage.credits} crÃ©ditos${creditPackage.bonus > 0 ? ` (+${creditPackage.bonus} bÃ´nus)` : ''}`,
                            images: ['https://yourapp.com/credits-icon.png'], // Opcional
                        },
                        unit_amount: Math.round(Number(creditPackage.price) * 100), // Centavos
                    },
                    quantity: 1,
                },
            ],
            metadata: {
                type: 'credits',
                packageId: creditPackage.id,
                teamId: team.id,
                userId,
                credits: creditPackage.credits.toString(),
                bonus: creditPackage.bonus.toString(),
            },
            success_url: `${process.env.FRONTEND_URL}/billing?success=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL}/billing?canceled=true`,
        });

        // 4. Criar registro de payment intent (pending)
        await this.prisma.payment.create({
            data: {
                team: { connect: { id: team.id } },
                providerPaymentId: session.payment_intent as string || session.id,
                provider: 'stripe',
                amount: creditPackage.price,
                status: 'PENDING',
                type: 'CREDITS',
                metadata: {
                    packageId: creditPackage.id,
                    credits: creditPackage.credits,
                    bonus: creditPackage.bonus,
                },
            },
        });

        return {
            success: true,
            checkoutUrl: session.url,
            sessionId: session.id,
        };
    }

    @Post('subscription')
    @ApiOperation({ summary: 'Cria sessÃ£o Stripe Checkout para upgrade de plano' })
    async createSubscriptionCheckout(
        @Body() body: { planId: string; billingPeriod: 'monthly' | 'yearly' },
        @Request() req: any,
    ) {
        const userId = req.user.id;

        // 1. Buscar plano
        const plan = await this.prisma.plan.findUnique({
            where: { id: body.planId },
        });

        if (!plan) {
            throw new Error('Plano nÃ£o encontrado');
        }

        // 2. Buscar team
        const team = await this.prisma.team.findFirst({
            where: { ownerId: userId },
            include: { subscription: true },
        });

        if (!team) {
            throw new Error('Team nÃ£o encontrado');
        }

        // 3. Verificar se jÃ¡ tem assinatura ativa
        if (team.subscription && team.subscription.stripeSubscriptionId) {
            // Se tem assinatura, fazer upgrade via Stripe Billing Portal
            const portalSession = await this.stripe.billingPortal.sessions.create({
                customer: team.subscription.stripeCustomerId!,
                return_url: `${process.env.FRONTEND_URL}/billing`,
            });

            return {
                success: true,
                checkoutUrl: portalSession.url,
                isPortal: true,
            };
        }

        // 4. Criar produto e preÃ§o no Stripe (idealmente isso deveria estar no seed)
        const price = body.billingPeriod === 'yearly'
            ? Math.round(Number(plan.price) * 10 * 100) // 10 meses (17% desconto)
            : Math.round(Number(plan.price) * 100);

        // 5. Criar sessÃ£o de checkout
        const session = await this.stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            mode: 'subscription',
            customer_email: req.user.email,
            line_items: [
                {
                    price_data: {
                        currency: 'brl',
                        product_data: {
                            name: `Plano ${plan.name}`,
                            description: `FileFlow ${plan.name} - ${body.billingPeriod === 'yearly' ? 'Anual' : 'Mensal'}`,
                        },
                        unit_amount: body.billingPeriod === 'yearly' ? price : price,
                        recurring: {
                            interval: body.billingPeriod === 'yearly' ? 'year' : 'month',
                        },
                    },
                    quantity: 1,
                },
            ],
            subscription_data: {
                trial_period_days: plan.slug === 'pro' ? 3 : undefined,
                metadata: {
                    teamId: team.id,
                    planId: plan.id,
                    userId,
                },
            },
            metadata: {
                type: 'subscription',
                planId: plan.id,
                teamId: team.id,
                userId,
                billingPeriod: body.billingPeriod,
            },
            success_url: `${process.env.FRONTEND_URL}/billing?success=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_URL}/billing?canceled=true`,
        });

        return {
            success: true,
            checkoutUrl: session.url,
            sessionId: session.id,
        };
    }
}

