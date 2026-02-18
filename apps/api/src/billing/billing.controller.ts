import {
    Controller,
    Get,
    Post,
    Delete,
    Patch,
    Body,
    Param,
    UseGuards,
    Request,
    BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BillingService } from './billing.service';
import { CreditsService } from './credits.service';
import { TrialService } from './trial.service';
import { SubscriptionGuardService } from './subscription-guard.service';

@ApiTags('Billing')
@Controller('billing')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class BillingController {
    constructor(
        private billingService: BillingService,
        private creditsService: CreditsService,
        private trialService: TrialService,
        private subscriptionGuard: SubscriptionGuardService,
    ) { }

    // ==================== SUBSCRIPTION ====================

    @Get('subscription')
    @ApiOperation({ summary: 'Obterdetalhes da assinatura' })
    async getSubscription(@Request() req) {
        const subscription = await this.billingService.getSubscription(req.tenant.id);
        return {
            success: true,
            subscription,
        };
    }

    @Post('subscription')
    @ApiOperation({ summary: 'Criar assinatura' })
    async createSubscription(
        @Request() req,
        @Body() body: {
            planId: string;
            billingPeriod: 'MONTHLY' | 'YEARLY';
            paymentMethodId: string;
        },
    ) {
        const subscription = await this.billingService.createSubscription(
            req.tenant.id,
            body.planId,
            body.billingPeriod,
            body.paymentMethodId,
        );

        return {
            success: true,
            subscription,
        };
    }

    @Post('subscription/upgrade')
    @ApiOperation({ summary: 'Upgrade de plano' })
    async upgradeSubscription(
        @Request() req,
        @Body() body: { newPlanId: string },
    ) {
        const currentSub = await this.billingService.getSubscription(req.tenant.id);
        if (!currentSub) {
            throw new BadRequestException('Subscription not found');
        }

        const result = await this.billingService.upgradeSubscription(
            currentSub.id,
            body.newPlanId,
        );

        return {
            ...result,
            message: 'Upgrade realizado com sucesso',
        };
    }

    @Post('subscription/downgrade')
    @ApiOperation({ summary: 'Downgrade de plano' })
    async downgradeSubscription(
        @Request() req,
        @Body() body: { newPlanId: string },
    ) {
        const currentSub = await this.billingService.getSubscription(req.tenant.id);
        if (!currentSub) {
            throw new BadRequestException('Subscription not found');
        }

        const result = await this.billingService.downgradeSubscription(
            currentSub.id,
            body.newPlanId,
        );

        return result;
    }

    @Delete('subscription')
    @ApiOperation({ summary: 'Cancelar assinatura' })
    async cancelSubscription(
        @Request() req,
        @Body() body: { immediately?: boolean },
    ) {
        const currentSub = await this.billingService.getSubscription(req.tenant.id);
        if (!currentSub) {
            throw new BadRequestException('Subscription not found');
        }

        await this.billingService.cancelSubscription(
            currentSub.id,
            body.immediately || false,
        );

        return {
            success: true,
            message: body.immediately
                ? 'Assinatura cancelada imediatamente'
                : 'Assinatura cancelada ao final do período',
        };
    }

    // ==================== INVOICES ====================

    @Get('invoices')
    @ApiOperation({ summary: 'Listar faturas' })
    async listInvoices(@Request() req) {
        const invoices = await this.billingService.listInvoices(req.tenant.id);

        return {
            success: true,
            invoices,
        };
    }

    // ==================== CREDITS ====================

    @Get('credits/balance')
    @ApiOperation({ summary: 'Obter saldo de créditos' })
    async getCreditsBalance(@Request() req) {
        const balance = await this.creditsService.getBalance(req.tenant.id);

        return {
            success: true,
            balance,
        };
    }

    @Get('credits/packages')
    @ApiOperation({ summary: 'Listar pacotes de créditos' })
    getAvailablePackages() {
        const packages = this.creditsService.getAvailablePackages();

        return {
            success: true,
            packages,
        };
    }

    @Post('credits/purchase')
    @ApiOperation({ summary: 'Comprar créditos' })
    async purchaseCredits(
        @Request() req,
        @Body() body: { packageId: string; paymentMethodId: string },
    ) {
        const result = await this.creditsService.purchaseCredits(
            req.tenant.id,
            body.packageId,
            body.paymentMethodId,
        );

        return result;
    }

    @Get('credits/history')
    @ApiOperation({ summary: 'Histórico de transações de créditos' })
    async getCreditsHistory(@Request() req) {
        const transactions = await this.creditsService.getTransactionHistory(req.tenant.id);

        return {
            success: true,
            transactions,
        };
    }

    // ==================== TRIAL ====================

    @Post('trial/start')
    @ApiOperation({ summary: 'Iniciar trial de 3 dias Pro' })
    async startTrial(@Request() req) {
        const result = await this.trialService.startProTrial(req.tenant.id);

        return result;
    }

    @Get('trial/eligible')
    @ApiOperation({ summary: 'Verificar elegibilidade para trial' })
    async checkTrialEligibility(@Request() req) {
        const canUseTrial = await this.trialService.canUseTrial(req.tenant.id);

        return {
            success: true,
            eligible: canUseTrial,
        };
    }

    // ==================== STATUS ====================

    @Get('status')
    @ApiOperation({ summary: 'Status da conta (bloqueios, avisos)' })
    async getAccountStatus(@Request() req) {
        const status = await this.subscriptionGuard.canUseResources(req.tenant.id);

        return {
            success: true,
            ...status,
        };
    }
}
