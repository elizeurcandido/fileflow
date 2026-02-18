import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ApiKeysService } from '../../api-hub/api-keys.service';
import { ApiLoggingService } from '../../api-hub/api-logging.service';

@Injectable()
export class ApiKeyAuthGuard implements CanActivate {
    constructor(
        private apiKeysService: ApiKeysService,
        private apiLoggingService: ApiLoggingService,
    ) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const startTime = Date.now();

        try {
            // Extrair API key do header
            const apiKeyString = request.headers['x-api-key'];

            if (!apiKeyString) {
                throw new UnauthorizedException('API key é obrigatória. Use header X-API-Key');
            }

            // Validar key
            const apiKey = await this.apiKeysService.validateApiKey(apiKeyString);

            if (!apiKey) {
                throw new UnauthorizedException('API key inválida ou expirada');
            }

            // Verificar rate limit
            const allowed = await this.apiKeysService.checkRateLimit(
                apiKey.id,
                apiKey.rateLimitPerMinute,
                apiKey.rateLimitPerDay,
            );

            if (!allowed) {
                const status = await this.apiKeysService.getRateLimitStatus(apiKey.id);

                // Log da requisição bloqueada
                await this.apiLoggingService.logRequest({
                    apiKeyId: apiKey.id,
                    teamId: apiKey.teamId,
                    endpoint: request.url,
                    method: request.method,
                    statusCode: 429,
                    responseTimeMs: Date.now() - startTime,
                    ipAddress: request.ip,
                    userAgent: request.headers['user-agent'],
                    errorMessage: 'Rate limit exceeded',
                });

                throw new UnauthorizedException({
                    statusCode: 429,
                    message: 'Rate limit excedido',
                    rateLimitRemaining: status.minuteRemaining,
                    rateLimitReset: status.resetAt,
                });
            }

            // Anexar dados ao request
            request.apiKey = apiKey;
            request.team = { id: apiKey.teamId };
            request.apiKeyId = apiKey.id;
            request._startTime = startTime;

            // Obter status de rate limit para headers
            const rateLimitStatus = await this.apiKeysService.getRateLimitStatus(apiKey.id);
            request._rateLimitStatus = rateLimitStatus;

            return true;
        } catch (error) {
            // Log de erro
            if (request.apiKeyId) {
                await this.apiLoggingService.logRequest({
                    apiKeyId: request.apiKeyId,
                    teamId: request.team?.id,
                    endpoint: request.url,
                    method: request.method,
                    statusCode: error.status || 401,
                    responseTimeMs: Date.now() - startTime,
                    ipAddress: request.ip,
                    userAgent: request.headers['user-agent'],
                    errorMessage: error.message,
                });
            }

            throw error;
        }
    }
}
