import {
    Controller,
    Post,
    Body,
    Headers,
    UnauthorizedException,
    BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SubscriptionStatus } from '@fileflow/database';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from './credits.service';

/**
 * Internal billing endpoints called by the frontend webhook proxy.
 * Protected by x-api-key header (INTERNAL_API_KEY) instead of JWT.
 */
@ApiTags('Billing - Internal')
@Controller('billing')
export class BillingInternalController {
    constructor(
        private creditsService: CreditsService,
        private readonly prisma: PrismaService,
    ) {}

    /**
     * Validates the internal API key from the x-api-key header.
     */
    private validateApiKey(apiKey: string): void {
        const expectedKey = process.env.INTERNAL_API_KEY;
        if (!expectedKey || apiKey !== expectedKey) {
            throw new UnauthorizedException('Invalid internal API key');
        }
    }

    /**
     * POST /billing/credits/add
     * Called by the frontend Stripe webhook handler after a credit purchase checkout completes.
     */
    @Post('credits/add')
    @ApiOperation({ summary: 'Adicionar crÃ©ditos (uso interno - webhook)' })
    async addCredits(
        @Headers('x-api-key') apiKey: string,
        @Body() body: {
            teamId: string;
            userId: string;
            amount: number;
            source: string;
            stripeSessionId?: string;
        },
    ) {
        this.validateApiKey(apiKey);

        const { teamId, userId, amount, source, stripeSessionId } = body;

        if (!teamId || !amount || amount <= 0) {
            throw new BadRequestException('teamId and a positive amount are required');
        }

        const wallet = await this.creditsService.addCredits(
            teamId,
            amount,
            'PURCHASE',
            `${source || 'STRIPE_PURCHASE'} - Session: ${stripeSessionId || 'N/A'}`,
            userId,
        );

        return {
            success: true,
            balance: wallet.balance,
        };
    }

    /**
     * POST /billing/subscription/sync
     * Called by the frontend Stripe webhook handler to sync subscription state.
     */
    @Post('subscription/sync')
    @ApiOperation({ summary: 'Sincronizar assinatura (uso interno - webhook)' })
    async syncSubscription(
        @Headers('x-api-key') apiKey: string,
        @Body() body: {
            teamId: string;
            stripeSubscriptionId: string;
            stripeCustomerId: string;
            status: string;
            currentPeriodEnd: string;
            canceledAt?: string | null;
        },
    ) {
        this.validateApiKey(apiKey);

        const { teamId, stripeSubscriptionId, stripeCustomerId, status, currentPeriodEnd, canceledAt } = body;

        if (!teamId || !stripeSubscriptionId) {
            throw new BadRequestException('teamId and stripeSubscriptionId are required');
        }

        const statusMap: Record<string, SubscriptionStatus> = {
            active: SubscriptionStatus.ACTIVE,
            past_due: SubscriptionStatus.PAST_DUE,
            canceled: SubscriptionStatus.CANCELED,
            trialing: SubscriptionStatus.TRIALING,
        };
        const mappedStatus = statusMap[status] || SubscriptionStatus.ACTIVE;

        // Update stripeCustomerId on the team
        await this.prisma.team.update({
            where: { id: teamId },
            data: { stripeCustomerId },
        });

        // Upsert subscription
        const existingSub = await this.prisma.subscription.findUnique({
            where: { teamId },
        });

        if (existingSub) {
            await this.prisma.subscription.update({
                where: { teamId },
                data: {
                    stripeSubscriptionId,
                    stripeCustomerId,
                    status: mappedStatus,
                    currentPeriodEnd: new Date(currentPeriodEnd),
                    canceledAt: canceledAt ? new Date(canceledAt) : null,
                },
            });
        } else {
            // Find a default plan to link
            const defaultPlan = await this.prisma.plan.findFirst({
                where: { isActive: true },
                orderBy: { price: 'asc' },
            });

            if (!defaultPlan) {
                throw new BadRequestException('No active plan found in database');
            }

            await this.prisma.subscription.create({
                data: {
                    teamId,
                    planId: defaultPlan.id,
                    stripeSubscriptionId,
                    stripeCustomerId,
                    status: mappedStatus,
                    currentPeriodStart: new Date(),
                    currentPeriodEnd: new Date(currentPeriodEnd),
                    canceledAt: canceledAt ? new Date(canceledAt) : null,
                },
            });
        }

        return {
            success: true,
            message: 'Subscription synced',
        };
    }
}

