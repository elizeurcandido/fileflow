import {
    Controller,
    Post,
    Get,
    Delete,
    Patch,
    Param,
    Body,
    Query,
    UseGuards,
    ParseIntPipe,
    DefaultValuePipe,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeysService } from './api-keys.service';
import { ApiLoggingService } from './api-logging.service';
import { WebhooksService } from './webhooks.service';
import { TeamId } from '../common/decorators/team.decorator';
import { CurrentUserId } from '../common/decorators/current-user.decorator';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { UpdateRateLimitsDto } from './dto/update-rate-limits.dto';
import { CreateWebhookDto } from './dto/create-webhook.dto';

@ApiTags('API Hub')
@Controller('api-hub')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ApiHubController {
    constructor(
        private apiKeysService: ApiKeysService,
        private apiLoggingService: ApiLoggingService,
        private webhooksService: WebhooksService,
    ) { }

    // ==================== API KEYS ====================

    @Post('keys')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Criar nova API key' })
    @ApiResponse({ status: 201, description: 'API key criada com sucesso' })
    @ApiResponse({ status: 400, description: 'Dados inválidos' })
    async createApiKey(
        @TeamId() teamId: string,
        @CurrentUserId() userId: string,
        @Body() dto: CreateApiKeyDto,
    ) {
        const result = await this.apiKeysService.createApiKey(teamId, userId, dto);

        return {
            data: {
                apiKey: {
                    id: result.apiKey.id,
                    name: result.apiKey.name,
                    keyPreview: `${result.apiKey.keyPrefix}${'*'.repeat(48)}`,
                    rateLimitPerMinute: result.apiKey.rateLimitPerMinute,
                    rateLimitPerDay: result.apiKey.rateLimitPerDay,
                    createdAt: result.apiKey.createdAt,
                },
                // Campo sensível temporário – aparece só nesta resposta
                temporaryFullKey: result.keyString,
            },
            message: 'API Key criada. Copie a chave completa agora — ela não será exibida novamente.',
        };
    }

    @Get('keys')
    @ApiOperation({ summary: 'Listar API keys' })
    @ApiResponse({ status: 200, description: 'Lista de API keys' })
    async listApiKeys(@TeamId() teamId: string) {
        const keys = await this.apiKeysService.listApiKeys(teamId);
        return { data: keys };
    }

    @Delete('keys/:id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Revogar API key' })
    @ApiResponse({ status: 200, description: 'API key revogada' })
    @ApiResponse({ status: 404, description: 'API key não encontrada' })
    async revokeApiKey(
        @TeamId() teamId: string,
        @Param('id') keyId: string,
    ) {
        await this.apiKeysService.revokeApiKey(keyId, teamId);
        return { message: 'API key revogada com sucesso' };
    }

    @Patch('keys/:id/limits')
    @ApiOperation({ summary: 'Atualizar rate limits' })
    @ApiResponse({ status: 200, description: 'Rate limits atualizados' })
    async updateRateLimits(
        @TeamId() teamId: string,
        @Param('id') keyId: string,
        @Body() dto: UpdateRateLimitsDto,
    ) {
        await this.apiKeysService.updateRateLimits(
            keyId,
            teamId,
            dto.rateLimitPerMinute,
            dto.rateLimitPerDay,
        );
        return { message: 'Rate limits atualizados' };
    }

    @Get('keys/:id/usage')
    @ApiOperation({ summary: 'Estatísticas de uso da API key' })
    @ApiQuery({
        name: 'days',
        required: false,
        type: Number,
        description: 'Período em dias (máx 90)',
        example: 30
    })
    @ApiResponse({ status: 200, description: 'Estatísticas de uso' })
    async getKeyUsage(
        @TeamId() teamId: string,
        @Param('id') keyId: string,
        @Query('days', new DefaultValuePipe(7), ParseIntPipe) days: number,
    ) {
        // Limitar valor máximo para evitar sobrecarga
        const safeDays = Math.min(Math.max(1, days), 90);

        // Passa teamId para validação de ownership
        const stats = await this.apiLoggingService.getUsageStats(keyId, safeDays, teamId);
        return { data: stats };
    }

    // ==================== LOGS ====================

    @Get('logs')
    @ApiOperation({ summary: 'Listar logs de API' })
    @ApiQuery({
        name: 'limit',
        required: false,
        type: Number,
        description: 'Limite de logs (máx 1000)',
        example: 100
    })
    @ApiResponse({ status: 200, description: 'Lista de logs' })
    async getLogs(
        @TeamId() teamId: string,
        @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit: number,
    ) {
        // Limitar valor máximo
        const safeLimit = Math.min(Math.max(1, limit), 1000);
        const logs = await this.apiLoggingService.getRecentLogs(teamId, safeLimit);
        return { data: logs };
    }

    // ==================== WEBHOOKS ====================

    @Post('webhooks')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Criar webhook' })
    @ApiResponse({ status: 201, description: 'Webhook criado com sucesso' })
    @ApiResponse({ status: 400, description: 'Dados inválidos' })
    async createWebhook(
        @TeamId() teamId: string,
        @Body() dto: CreateWebhookDto,
    ) {
        const webhook = await this.webhooksService.createWebhook(
            teamId,
            dto.url,
            dto.events,
            dto.description,
        );

        return {
            data: {
                id: webhook.id,
                url: webhook.url,
                events: webhook.events,
                secret: webhook.secret, // Full secret na criação
                description: webhook.description,
                createdAt: webhook.createdAt,
            },
            message: 'Webhook criado. Guarde o secret para validar assinaturas.',
        };
    }

    @Get('webhooks')
    @ApiOperation({ summary: 'Listar webhooks' })
    @ApiResponse({ status: 200, description: 'Lista de webhooks' })
    async listWebhooks(@TeamId() teamId: string) {
        const webhooks = await this.webhooksService.listWebhooks(teamId);

        // Mascarar secrets na listagem
        return {
            data: webhooks.map((wh) => ({
                ...wh,
                secret: `${wh.secret.slice(0, 8)}${'*'.repeat(48)}`,
            })),
        };
    }

    @Get('webhooks/:id/stats')
    @ApiOperation({ summary: 'Estatísticas de webhook' })
    @ApiResponse({ status: 200, description: 'Estatísticas do webhook' })
    async getWebhookStats(
        @TeamId() teamId: string,
        @Param('id') webhookId: string,
    ) {
        const stats = await this.webhooksService.getWebhookStats(webhookId, teamId);
        return { data: stats };
    }

    @Delete('webhooks/:id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Deletar webhook' })
    @ApiResponse({ status: 200, description: 'Webhook deletado' })
    async deleteWebhook(
        @TeamId() teamId: string,
        @Param('id') webhookId: string,
    ) {
        await this.webhooksService.deleteWebhook(webhookId, teamId);
        return { message: 'Webhook deletado com sucesso' };
    }

    @Post('webhooks/deliveries/:id/retry')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reenviar webhook' })
    @ApiResponse({ status: 200, description: 'Webhook reenviado' })
    async retryWebhook(
        @TeamId() teamId: string,
        @Param('id') deliveryId: string,
    ) {
        // Passa tenant para validar ownership da delivery
        await this.webhooksService.retryDelivery(deliveryId, teamId);
        return { message: 'Webhook reenviado para processamento' };
    }
}
