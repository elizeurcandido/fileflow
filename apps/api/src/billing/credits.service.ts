import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import Stripe from 'stripe';

// Pacotes de crÃ©ditos
const CREDIT_PACKAGES = [
    { id: 'pack_100', credits: 100, price: 9.99, bonus: 0 },
    { id: 'pack_500', credits: 500, price: 39.99, bonus: 50 },
    { id: 'pack_1000', credits: 1000, price: 69.99, bonus: 150 },
    { id: 'pack_5000', credits: 5000, price: 299.99, bonus: 1000 },
];

// Custo por operaÃ§Ã£o
const CREDIT_COSTS = {
    PDF_MERGE: 1,
    PDF_SPLIT: 1,
    PDF_COMPRESS: 2,
    PDF_TO_IMAGE: 3,
    IMAGE_TO_PDF: 2,
    PDF_TO_WORD: 5,
    OCR: 10,
    STUDIO_PROCESS: 1,
    REORDER_PAGES: 1,
    ROTATE_PAGES: 1,
    PROTECT_PDF: 1,
};

@Injectable()
export class CreditsService {
    public stripe: Stripe;
    

    constructor(private readonly prisma: PrismaService) {
        if (!process.env.STRIPE_SECRET_KEY) {
            throw new Error('STRIPE_SECRET_KEY is required');
        }
        this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
            apiVersion: '2023-10-16',
        });
    }

    /**
     * Comprar crÃ©ditos
     */
    async purchaseCredits(
        teamId: string,
        packageId: string,
        paymentMethodId: string,
    ) {
        const team = await this.prisma.team.findUnique({
            where: { id: teamId },
            include: { owner: true },
        });

        const package_ = CREDIT_PACKAGES.find(p => p.id === packageId);

        if (!package_) {
            throw new BadRequestException('Pacote de crÃ©ditos invÃ¡lido');
        }

        if (!team) {
            throw new BadRequestException('Team not found');
        }

        // Criar ou obter customer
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

        // Criar payment intent
        const paymentIntent = await this.stripe.paymentIntents.create({
            customer: stripeCustomerId,
            amount: Math.round(package_.price * 100),
            currency: 'brl',
            payment_method: paymentMethodId,
            confirm: true,
            description: `${package_.credits} crÃ©ditos (+${package_.bonus} bonus)`,
            metadata: {
                type: 'credits_purchase',
                teamId,
                packageId,
                credits: package_.credits.toString(),
                bonus: package_.bonus.toString(),
            },
        });

        if (paymentIntent.status === 'succeeded') {
            // Adicionar crÃ©ditos
            const totalCredits = package_.credits + package_.bonus;
            await this.addCredits(teamId, totalCredits, 'PURCHASE', `Compra de ${package_.credits} crÃ©ditos`);

            // Registrar pagamento
            await this.prisma.payment.create({
                data: {
                    subscriptionId: null, // NÃ£o Ã© assinatura
                    amount: package_.price,
                    currency: 'BRL',
                    status: 'COMPLETED',
                    provider: 'stripe',
                    providerPaymentId: paymentIntent.id,
                    paidAt: new Date(),
                },
            });

            return {
                success: true,
                creditsAdded: totalCredits,
                newBalance: await this.getBalance(teamId),
            };
        }

        throw new BadRequestException('Falha no pagamento');
    }

    /**
     * Adicionar crÃ©ditos
     */
    async addCredits(
        teamId: string,
        amount: number,
        type: 'PURCHASE' | 'BONUS' | 'REFUND',
        description: string,
        userId?: string,
    ) {
        // Obter ou criar wallet
        let wallet = await this.prisma.creditWallet.findUnique({
            where: { teamId },
        });

        if (!wallet) {
            const team = await this.prisma.team.findUnique({
                where: { id: teamId },
            });

            if (!team) {
                throw new Error('Team not found');
            }

            wallet = await this.prisma.creditWallet.create({
                data: {
                    teamId,
                    userId: userId || team.ownerId,
                    balance: 0,
                },
            });
        }

        // Atualizar saldo
        wallet = await this.prisma.creditWallet.update({
            where: { id: wallet.id },
            data: { balance: { increment: amount } },
        });

        // Registrar transaÃ§Ã£o
        await this.prisma.creditTransaction.create({
            data: {
                walletId: wallet.id,
                userId: userId || wallet.userId,
                amount,
                type,
                description,
            },
        });

        return wallet;
    }

    /**
     * Deduzir crÃ©ditos
     */
    async deductCredits(
        teamId: string,
        jobType: string,
        userId: string,
    ) {
        const cost = CREDIT_COSTS[jobType] || 1;

        const wallet = await this.prisma.creditWallet.findUnique({
            where: { teamId },
        });

        if (!wallet || wallet.balance < cost) {
            throw new BadRequestException('CrÃ©ditos insuficientes');
        }

        // Deduzir crÃ©ditos
        const updatedWallet = await this.prisma.creditWallet.update({
            where: { id: wallet.id },
            data: { balance: { decrement: cost } },
        });

        // Registrar transaÃ§Ã£o
        await this.prisma.creditTransaction.create({
            data: {
                walletId: wallet.id,
                userId,
                amount: -cost,
                type: 'USAGE',
                description: `Processamento: ${jobType}`,
            },
        });

        return {
            cost,
            newBalance: updatedWallet.balance,
        };
    }

    /**
     * Verificar se tem crÃ©ditos suficientes
     */
    async hasEnoughCredits(teamId: string, jobType: string): Promise<boolean> {
        const cost = CREDIT_COSTS[jobType] || 1;
        const wallet = await this.prisma.creditWallet.findUnique({
            where: { teamId },
        });

        return !!(wallet && wallet.balance >= cost);
    }

    /**
     * Obter saldo
     */
    async getBalance(teamId: string): Promise<number> {
        const wallet = await this.prisma.creditWallet.findUnique({
            where: { teamId },
        });

        return wallet?.balance || 0;
    }

    /**
     * HistÃ³rico de transaÃ§Ãµes
     */
    async getTransactionHistory(teamId: string, limit: number = 50) {
        const wallet = await this.prisma.creditWallet.findUnique({
            where: { teamId },
        });

        if (!wallet) {
            return [];
        }

        return this.prisma.creditTransaction.findMany({
            where: { walletId: wallet.id },
            orderBy: { createdAt: 'desc' },
            take: limit,
            include: {
                user: {
                    select: { name: true, email: true },
                },
            },
        });
    }

    /**
     * Listar pacotes disponÃ­veis
     */
    getAvailablePackages() {
        return CREDIT_PACKAGES;
    }

    /**
     * Obter custo de operaÃ§Ã£o
     */
    getCost(jobType: string): number {
        return CREDIT_COSTS[jobType] || 1;
    }
}

