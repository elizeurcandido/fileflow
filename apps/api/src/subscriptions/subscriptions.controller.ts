import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SubscriptionsService } from './subscriptions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TeamId } from '../common/decorators/team.decorator';

@ApiTags('Subscriptions')
@Controller('subscriptions')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class SubscriptionsController {
    constructor(private subscriptionsService: SubscriptionsService) { }

    @Get('current')
    @ApiOperation({ summary: 'Obter assinatura atual do time' })
    async getCurrent(@TeamId() teamId: string) {
        const subscription = await this.subscriptionsService.getCurrentSubscription(teamId);
        return { success: true, data: subscription };
    }

    @Get('plans')
    @ApiOperation({ summary: 'Listar planos ativos' })
    async getPlans() {
        const plans = await this.subscriptionsService.listActivePlans();
        return { success: true, data: plans };
    }
}
