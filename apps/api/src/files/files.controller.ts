import {
    Controller,
    Post,
    Get,
    Param,
    Query,
    Body,
    UseGuards,
    UploadedFile,
    UseInterceptors,
    Request,
    BadRequestException,
    NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FilesService } from './files.service';
import { JobType } from '@fileflow/types';

@ApiTags('files')
@Controller('files')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class FilesController {
    constructor(private filesService: FilesService) { }

    @Get()
    @ApiOperation({ summary: 'List files for current team' })
    async listFiles(
        @Query('page') page: string,
        @Query('limit') limit: string,
        @Request() req,
    ) {
        const data = await this.filesService.listFiles(
            req.user.teamId,
            page ? parseInt(page, 10) : 1,
            limit ? parseInt(limit, 10) : 20,
        );

        return {
            success: true,
            data,
        };
    }

    @Post('upload')
    @ApiOperation({ summary: 'Upload a file' })
    @ApiConsumes('multipart/form-data')
    @UseInterceptors(FileInterceptor('file'))
    async uploadFile(
        @UploadedFile() file: Express.Multer.File,
        @Request() req,
    ) {
        if (!file) {
            throw new BadRequestException('No file provided');
        }

        const uploadedFile = await this.filesService.uploadFile(
            file,
            req.user.teamId,
            req.user.userId,
            req.user.subscription,
        );

        return {
            success: true,
            file: {
                id: uploadedFile.id,
                name: uploadedFile.originalName,
                size: Number(uploadedFile.size),
                type: uploadedFile.mimeType,
            },
        };
    }

    @Post('process')
    @ApiOperation({ summary: 'Create a processing job' })
    async createProcessingJob(
        @Body() body: {
            type: JobType;
            inputFiles: string[];
            options?: any;
        },
        @Request() req,
    ) {
        const job = await this.filesService.createJob(
            req.user.teamId,
            req.user.userId,
            body.type,
            body.inputFiles,
            body.options || {},
        );

        return {
            success: true,
            job: {
                id: job.id,
                type: job.type,
                status: job.status,
                progress: job.progress,
            },
        };
    }

    @Get('jobs/:jobId')
    @ApiOperation({ summary: 'Get job status' })
    async getJobStatus(@Param('jobId') jobId: string, @Request() req) {
        const job = await this.filesService.getJobStatus(jobId, req.user.teamId);

        if (!job) {
            throw new NotFoundException('Job not found');
        }

        return {
            success: true,
            job: {
                id: job.id,
                type: job.type,
                status: job.status,
                progress: job.progress,
                error: job.error,
                outputFileId: job.outputFileId || null,
                createdAt: job.queuedAt,
                completedAt: job.completedAt,
            },
        };
    }

    @Get(':fileId/download')
    @ApiOperation({ summary: 'Get download link for a file' })
    async getDownloadLink(@Param('fileId') fileId: string, @Request() req) {
        const downloadUrl = await this.filesService.getDownloadLink(
            fileId,
            req.user.teamId,
        );

        return {
            success: true,
            downloadUrl,
            expiresIn: 3600, // 1 hour
        };
    }
}
