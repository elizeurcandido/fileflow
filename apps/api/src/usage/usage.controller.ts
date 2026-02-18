import {
    Controller,
    Get,
    Query,
    UseGuards,
    Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsageService } from './usage.service';

@ApiTags('usage')
@Controller('usage')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UsageController {
    constructor(private usageService: UsageService) { }

    @Get('current')
    @ApiOperation({ summary: 'Obter uso atual do dia' })
    async getCurrentUsage(@Request() req) {
        const usage = await this.usageService.getDailyUsage(req.user.teamId);
        const limits = require('@fileflow/config').PLAN_LIMITS[req.user.subscription.plan];

        return {
            success: true,
            data: {
                date: usage.date,
                filesUploaded: usage.filesUploaded,
                limit: limits.filesPerDay === -1 ? null : limits.filesPerDay,
                remaining: limits.filesPerDay === -1
                    ? null
                    : Math.max(0, limits.filesPerDay - usage.filesUploaded),
                totalSize: usage.totalSize,
                ocrJobs: usage.ocrJobs,
                totalJobs: usage.totalJobs,
                plan: req.user.subscription.plan,
            },
        };
    }

    @Get('history')
    @ApiOperation({ summary: 'Obter histórico de uso' })
    async getUsageHistory(
        @Query('days') days: string = '7',
        @Request() req,
    ) {
        const history = await this.usageService.getUsageHistory(
            req.user.teamId,
            parseInt(days),
        );

        return {
            success: true,
            data: history,
        };
    }

    @Get('monthly')
    @ApiOperation({ summary: 'Obter estatísticas mensais' })
    async getMonthlyStats(@Request() req) {
        const stats = await this.usageService.getMonthlyStats(req.user.teamId);

        return {
            success: true,
            data: stats,
        };
    }
}
