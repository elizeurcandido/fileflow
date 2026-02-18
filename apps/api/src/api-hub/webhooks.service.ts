import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Webhook, WebhookDelivery } from '@fileflow/database';
import { PrismaService } from '../prisma/prisma.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as crypto from 'crypto';
import axios from 'axios';
import { Prisma } from '@prisma/client';

export interface WebhookStats {
    [key: string]: unknown;
}

interface WebhookPayload {
    event: string;
    timestamp: string;
    data: Prisma.InputJsonValue;
}

type WebhookDeliveryWithWebhook = WebhookDelivery & {
    webhook: Webhook;
};

@Injectable()
export class WebhooksService {
    constructor(private readonly prisma: PrismaService) {}

    /**
     * Criar webhook
     */
    async createWebhook(
        teamId: string,
        url: string,
        events: string[],
        description?: string,
    ): Promise<Webhook> {
        const secret = crypto.randomBytes(32).toString('hex');

        return this.prisma.webhook.create({
            data: {
                teamId,
                url,
                secret,
                events,
                description,
                isActive: true,
            },
        });
    }

    /**
     * Disparar webhook
     */
    async triggerWebhook(
        teamId: string,
        eventType: string,
        data: Prisma.InputJsonValue,
        jobId?: string,
    ): Promise<void> {
        const webhooks = await this.prisma.webhook.findMany({
            where: { teamId, isActive: true },
        });

        const matchingWebhooks = webhooks.filter((wh) => wh.events.includes(eventType));

        for (const webhook of matchingWebhooks) {
            const payload: WebhookPayload = {
                event: eventType,
                timestamp: new Date().toISOString(),
                data,
            };

            await this.prisma.webhookDelivery.create({
                data: {
                    webhookId: webhook.id,
                    jobId,
                    eventType,
                    payload: payload as unknown as Prisma.InputJsonValue,
                    status: 'PENDING',
                    attempts: 0,
                    nextRetryAt: new Date(),
                },
            });
        }
    }

    /**
     * Processar deliveries pendentes (cron)
     */
    @Cron(CronExpression.EVERY_MINUTE)
    async processWebhookDeliveries(): Promise<void> {
        const pendingDeliveries = await this.prisma.webhookDelivery.findMany({
            where: { status: 'PENDING' },
            include: { webhook: true },
            take: 50,
        });

        for (const delivery of pendingDeliveries) {
            if (delivery.nextRetryAt && new Date(delivery.nextRetryAt) > new Date()) {
                continue;
            }

            if (delivery.attempts >= delivery.maxAttempts) {
                await this.prisma.webhookDelivery.update({
                    where: { id: delivery.id },
                    data: {
                        status: 'FAILED',
                        errorMessage: 'Max retry attempts exceeded',
                    },
                });
                continue;
            }

            await this.deliverWebhook(delivery as WebhookDeliveryWithWebhook);
        }
    }

    /**
     * Entregar webhook individual
     */
    private async deliverWebhook(delivery: WebhookDeliveryWithWebhook): Promise<void> {
        const webhook = delivery.webhook;

        try {
            const signature = crypto
                .createHmac('sha256', webhook.secret)
                .update(JSON.stringify(delivery.payload))
                .digest('hex');

            const response = await axios.post(webhook.url, delivery.payload, {
                headers: {
                    'Content-Type': 'application/json',
                    'X-FileFlow-Signature': `sha256=${signature}`,
                    'X-FileFlow-Event': delivery.eventType,
                    'X-FileFlow-Delivery': delivery.id,
                },
                timeout: 10000,
            });

            await this.prisma.webhookDelivery.update({
                where: { id: delivery.id },
                data: {
                    status: 'DELIVERED',
                    attempts: delivery.attempts + 1,
                    responseStatus: response.status,
                    responseBody: JSON.stringify(response.data).slice(0, 1000),
                    deliveredAt: new Date(),
                },
            });
        } catch (error: unknown) {
            const axiosError = axios.isAxiosError(error) ? error : null;
            const nextRetryAt = this.calculateNextRetry(delivery.attempts);

            await this.prisma.webhookDelivery.update({
                where: { id: delivery.id },
                data: {
                    attempts: delivery.attempts + 1,
                    responseStatus: axiosError?.response?.status,
                    errorMessage: error instanceof Error ? error.message : 'Unknown webhook delivery error',
                    nextRetryAt,
                },
            });
        }
    }

    /**
     * Calcular próximo retry (backoff exponencial)
     */
    private calculateNextRetry(attempts: number): Date {
        const delays = [60000, 300000, 900000]; // 1min, 5min, 15min
        const delay = delays[Math.min(attempts, delays.length - 1)];
        return new Date(Date.now() + delay);
    }

    /**
     * Listar webhooks do tenant
     */
    async listWebhooks(teamId: string): Promise<Webhook[]> {
        return this.prisma.webhook.findMany({
            where: { teamId },
            orderBy: { createdAt: 'desc' },
        });
    }

    /**
     * Obter estatísticas de webhook
     */
    async getWebhookStats(webhookId: string, teamId?: string): Promise<WebhookStats> {
        // Validação de ownership
        if (teamId) {
            const webhook = await this.prisma.webhook.findUnique({
                where: { id: webhookId },
            });

            if (!webhook || webhook.teamId !== teamId) {
                throw new NotFoundException('Webhook não encontrado ou não pertence ao seu tenant');
            }
        }

        try {
            const result = await this.prisma.$queryRaw<WebhookStats[]>`
                SELECT * FROM webhook_statistics WHERE webhook_id = ${webhookId}
            `;
            return result[0] || {};
        } catch (e) {
            // Se a view não existir, retornar vazio ou tratar erro
            console.warn('Erro ao buscar estatísticas de webhook (view pode não existir)', e);
            return {};
        }
    }

    /**
     * Deletar webhook
     */
    async deleteWebhook(webhookId: string, teamId: string): Promise<void> {
        // Prisma deleteMany para garantir filtro por teamId, ou findFirst + delete
        const result = await this.prisma.webhook.deleteMany({
            where: { id: webhookId, teamId }
        });

        if (result.count === 0) {
            throw new NotFoundException('Webhook não encontrado');
        }
    }

    /**
     * Reenviar delivery falha
     */
    async retryDelivery(deliveryId: string, teamId?: string): Promise<void> {
        const delivery = await this.prisma.webhookDelivery.findUnique({
            where: { id: deliveryId },
            include: { webhook: true },
        });

        if (!delivery) {
            throw new NotFoundException('Delivery não encontrada');
        }

        // Validação de ownership
        if (teamId && delivery.webhook.teamId !== teamId) {
            throw new ForbiddenException('Esta delivery não pertence ao seu tenant');
        }

        await this.prisma.webhookDelivery.update({
            where: { id: deliveryId },
            data: {
                status: 'PENDING',
                nextRetryAt: new Date(),
                errorMessage: null,
            },
        });
    }
}





