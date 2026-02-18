import {
    Controller,
    Get,
    Post,
    Delete,
    Param,
    Query,
    Body,
    UseGuards,
    Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { HistoryService } from './history.service';
import { JobType, JobStatus } from '@fileflow/types';

@ApiTags('history')
@Controller('history')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class HistoryController {
    constructor(private historyService: HistoryService) { }

    @Get()
    @ApiOperation({ summary: 'Listar histórico de jobs' })
    @ApiQuery({ name: 'tool', required: false, enum: JobType })
    @ApiQuery({ name: 'status', required: false, enum: JobStatus })
    @ApiQuery({ name: 'startDate', required: false, type: Date })
    @ApiQuery({ name: 'endDate', required: false, type: Date })
    @ApiQuery({ name: 'page', required: false, type: Number })
    @ApiQuery({ name: 'limit', required: false, type: Number })
    async getHistory(
        @Query('tool') tool?: JobType,
        @Query('status') status?: JobStatus,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string,
        @Query('page') page?: string,
        @Query('limit') limit?: string,
        @Request() req?,
    ) {
        const filters = {
            tool,
            status,
            startDate: startDate ? new Date(startDate) : undefined,
            endDate: endDate ? new Date(endDate) : undefined,
            page: page ? parseInt(page) : 1,
            limit: limit ? parseInt(limit) : 20,
        };

        const history = await this.historyService.getHistory(
            req.user.teamId,
            filters,
        );

        return {
            success: true,
            data: history,
        };
    }

    @Get(':jobId')
    @ApiOperation({ summary: 'Obter detalhes de um job' })
    async getJobDetails(@Param('jobId') jobId: string, @Request() req) {
        const job = await this.historyService.getJobDetails(
            jobId,
            req.user.teamId,
        );

        return {
            success: true,
            data: job,
        };
    }

    @Get(':jobId/download')
    @ApiOperation({ summary: 'Gerar link de download' })
    async getDownloadLink(@Param('jobId') jobId: string, @Request() req) {
        const downloadInfo = await this.historyService.getDownloadLink(
            jobId,
            req.user.teamId,
        );

        return {
            success: true,
            data: downloadInfo,
        };
    }

    @Post(':jobId/reprocess')
    @ApiOperation({ summary: 'Reprocessar job' })
    async reprocessJob(
        @Param('jobId') jobId: string,
        @Body() body: { options?: any },
        @Request() req,
    ) {
        const newJob = await this.historyService.reprocessJob(
            jobId,
            req.user.teamId,
            req.user.userId,
            body.options,
        );

        return {
            success: true,
            message: 'Job reprocessado com sucesso',
            data: {
                jobId: newJob.id,
                parentJobId: newJob.parentJobId,
                version: newJob.version,
                status: newJob.status,
            },
        };
    }

    @Get(':jobId/versions')
    @ApiOperation({ summary: 'Listar versões de um job' })
    async getVersions(@Param('jobId') jobId: string, @Request() req) {
        const versions = await this.historyService.getVersions(
            jobId,
            req.user.teamId,
        );

        return {
            success: true,
            data: { versions },
        };
    }

    @Delete(':jobId')
    @ApiOperation({ summary: 'Deletar job e arquivos' })
    async deleteJob(@Param('jobId') jobId: string, @Request() req) {
        await this.historyService.deleteJob(jobId, req.user.teamId);

        return {
            success: true,
            message: 'Job deletado com sucesso',
        };
    }
}
