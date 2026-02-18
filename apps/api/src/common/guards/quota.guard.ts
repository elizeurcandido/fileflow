import {
    Injectable,
    CanActivate,
    ExecutionContext,
    BadRequestException,
    ForbiddenException,
} from '@nestjs/common';
import { UsageService } from '../../usage/usage.service';

@Injectable()
export class QuotaGuard implements CanActivate {
    constructor(private usageService: UsageService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const { user, subscription } = request;

        if (!user || !subscription) {
            throw new BadRequestException('Usuário ou assinatura não encontrados');
        }

        const plan = subscription.plan;

        // Verificar quota diária para uploads
        const routePath = request.route?.path || '';

        if (routePath.includes('/upload')) {
            const quotaCheck = await this.usageService.checkQuota(
                user.teamId,
                plan,
                'upload',
            );

            if (!quotaCheck.allowed) {
                throw new BadRequestException({
                    error: 'Limite atingido',
                    message: quotaCheck.message,
                    current: quotaCheck.current,
                    limit: quotaCheck.limit,
                    resetAt: this.getNextResetTime(),
                    upgradeUrl: '/pricing',
                });
            }
        }

        return true;
    }

    private getNextResetTime(): string {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        return tomorrow.toISOString();
    }
}
