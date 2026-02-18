import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Param,
    Post,
    UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JobsService } from './jobs.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TeamId } from '../common/decorators/team.decorator';
import { CurrentUserId } from '../common/decorators/current-user.decorator';
import { JobType } from '@prisma/client';

@ApiTags('Jobs')
@Controller('jobs')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class JobsController {
    constructor(private jobsService: JobsService) { }

    @Get()
    @ApiOperation({ summary: 'Listar jobs do time' })
    async listJobs(@TeamId() teamId: string) {
        const jobs = await this.jobsService.getTeamJobs(teamId);
        return { success: true, data: jobs };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Obter detalhes de um job' })
    async getJob(
        @TeamId() teamId: string,
        @Param('id') jobId: string,
    ) {
        const job = await this.jobsService.getJob(jobId, teamId);
        return { success: true, data: job };
    }

    @Post()
    @ApiOperation({ summary: 'Criar job de processamento' })
    async createJob(
        @TeamId() teamId: string,
        @CurrentUserId() userId: string,
        @Body() body: {
            type: JobType;
            inputFileIds: string[];
            options?: Record<string, unknown>;
        },
    ) {
        if (!Object.values(JobType).includes(body.type)) {
            throw new BadRequestException('Tipo de job inválido');
        }

        if (!Array.isArray(body.inputFileIds) || body.inputFileIds.length === 0) {
            throw new BadRequestException('inputFileIds é obrigatório');
        }

        const job = await this.jobsService.createJob(
            teamId,
            userId,
            body.type,
            body.inputFileIds,
            body.options || {},
        );

        return { success: true, data: job };
    }
}
