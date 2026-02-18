import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminAnalyticsService } from './admin-analytics.service';

@ApiTags('Admin')
@Controller('admin')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AdminController {
    constructor(private analyticsService: AdminAnalyticsService) { }

    @Get('dashboard')
    @ApiOperation({ summary: 'Dashboard overview' })
    async getDashboard() {
        const overview = await this.analyticsService.getDashboardOverview();
        return { success: true, data: overview };
    }

    @Get('revenue')
    @ApiOperation({ summary: 'Métricas de receita' })
    async getRevenue(@Query('days') days?: string) {
        const period = days ? parseInt(days) : 30;
        const revenue = await this.analyticsService.getRevenueMetrics(period);
        return { success: true, period, data: revenue };
    }

    @Get('users')
    @ApiOperation({ summary: 'Estatísticas de usuários' })
    async getUsers() {
        const users = await this.analyticsService.getUserStatistics();
        return { success: true, data: users };
    }

    @Get('jobs')
    @ApiOperation({ summary: 'Estatísticas de jobs' })
    async getJobs(@Query('days') days?: string) {
        const period = days ? parseInt(days) : 30;
        const jobs = await this.analyticsService.getJobsStatistics(period);
        return { success: true, period, data: jobs };
    }

    @Get('conversions')
    @ApiOperation({ summary: 'Taxa de conversão' })
    async getConversions() {
        const conversions = await this.analyticsService.getConversionMetrics();
        return { success: true, data: conversions };
    }

    @Get('usage-by-plan')
    @ApiOperation({ summary: 'Uso por plano' })
    async getUsageByPlan(@Query('days') days?: string) {
        const period = days ? parseInt(days) : 30;
        const usage = await this.analyticsService.getUsageByPlan(period);
        return { success: true, period, data: usage };
    }

    @Get('system')
    @ApiOperation({ summary: 'Métricas de sistema' })
    async getSystem() {
        const system = await this.analyticsService.getSystemMetrics();
        return { success: true, data: system };
    }
}
