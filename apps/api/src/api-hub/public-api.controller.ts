import {
    Controller,
    Post,
    Get,
    Param,
    Body,
    UseGuards,
    Request,
    Response,
    UseInterceptors,
    UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { ApiKeyAuthGuard } from '../common/guards/api-key-auth.guard';
import { FilesService } from '../files/files.service';
import { JobsService } from '../jobs/jobs.service';
import { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { SubscriptionPlan } from '@fileflow/types';

interface RateLimitStatus {
    minuteRemaining: number;
    dayRemaining: number;
    resetAt: Date;
}

interface ApiRequest extends ExpressRequest {
    team: { id: string };
    apiKey: { id: string; createdBy: string };
    _rateLimitStatus?: RateLimitStatus;
}

const PUBLIC_API_SUBSCRIPTION = { plan: SubscriptionPlan.FREE };

@ApiTags('Public API v1')
@Controller('v1')
export class PublicApiController {
    constructor(
        private filesService: FilesService,
        private jobsService: JobsService,
    ) { }

    // ==================== COMPRESSION ====================

    @Post('compress')
    @UseGuards(ApiKeyAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Comprimir PDF' })
    @ApiHeader({ name: 'X-API-Key', required: true })
    async compressPdf(
        @Request() req: ApiRequest,
        @Response() res: ExpressResponse,
        @UploadedFile() file: Express.Multer.File,
        @Body('level') level: 'low' | 'medium' | 'high' = 'medium',
    ) {
        if (!file) {
            return res.status(400).json({ error: 'Arquivo não fornecido' });
        }

        const userId = req.apiKey.createdBy;
        const uploadedFile = await this.filesService.uploadFile(file, req.team.id, userId, PUBLIC_API_SUBSCRIPTION);

        const job = await this.jobsService.createJob(
            req.team.id,
            userId,
            'PDF_COMPRESS',
            [uploadedFile.id],
            { compressionLevel: level },
        );

        const rateLimitStatus = req._rateLimitStatus;
        this.addRateLimitHeaders(res, rateLimitStatus);

        return res.json({
            success: true,
            jobId: job.id,
            status: 'processing',
            statusUrl: `/v1/jobs/${job.id}`,
            downloadUrl: `/v1/jobs/${job.id}/download`,
            estimatedTime: '30-60 seconds',
        });
    }

    // ==================== CONVERSIONS ====================

    @Post('convert/pdf-to-image')
    @UseGuards(ApiKeyAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Converter PDF para imagem' })
    @ApiHeader({ name: 'X-API-Key', required: true })
    async pdfToImage(
        @Request() req: ApiRequest,
        @Response() res: ExpressResponse,
        @UploadedFile() file: Express.Multer.File,
        @Body('format') format: 'png' | 'jpeg' | 'webp' = 'png',
        @Body('dpi') dpi: number = 150,
    ) {
        if (!file) {
            return res.status(400).json({ error: 'Arquivo não fornecido' });
        }

        const userId = req.apiKey.createdBy;
        const uploadedFile = await this.filesService.uploadFile(file, req.team.id, userId, PUBLIC_API_SUBSCRIPTION);

        const job = await this.jobsService.createJob(
            req.team.id,
            userId,
            'PDF_TO_IMAGE',
            [uploadedFile.id],
            { format, dpi },
        );

        this.addRateLimitHeaders(res, req._rateLimitStatus);

        return res.json({
            success: true,
            jobId: job.id,
            status: 'processing',
            statusUrl: `/v1/jobs/${job.id}`,
            downloadUrl: `/v1/jobs/${job.id}/download`,
        });
    }

    @Post('convert/image-to-pdf')
    @UseGuards(ApiKeyAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Converter imagem para PDF' })
    @ApiHeader({ name: 'X-API-Key', required: true })
    async imageToPdf(
        @Request() req: ApiRequest,
        @Response() res: ExpressResponse,
        @UploadedFile() file: Express.Multer.File,
        @Body('pageSize') pageSize: string = 'A4',
    ) {
        if (!file) {
            return res.status(400).json({ error: 'Arquivo não fornecido' });
        }

        const userId = req.apiKey.createdBy;
        const uploadedFile = await this.filesService.uploadFile(file, req.team.id, userId, PUBLIC_API_SUBSCRIPTION);

        const job = await this.jobsService.createJob(
            req.team.id,
            userId,
            'IMAGE_TO_PDF',
            [uploadedFile.id],
            { pageSize },
        );

        this.addRateLimitHeaders(res, req._rateLimitStatus);

        return res.json({
            success: true,
            jobId: job.id,
            status: 'processing',
            statusUrl: `/v1/jobs/${job.id}`,
            downloadUrl: `/v1/jobs/${job.id}/download`,
        });
    }

    @Post('convert/pdf-to-word')
    @UseGuards(ApiKeyAuthGuard)
    @UseInterceptors(FileInterceptor('file'))
    @ApiOperation({ summary: 'Converter PDF para Word' })
    @ApiHeader({ name: 'X-API-Key', required: true })
    async pdfToWord(
        @Request() req: ApiRequest,
        @Response() res: ExpressResponse,
        @UploadedFile() file: Express.Multer.File,
    ) {
        if (!file) {
            return res.status(400).json({ error: 'Arquivo não fornecido' });
        }

        const userId = req.apiKey.createdBy;
        const uploadedFile = await this.filesService.uploadFile(file, req.team.id, userId, PUBLIC_API_SUBSCRIPTION);

        const job = await this.jobsService.createJob(
            req.team.id,
            userId,
            'PDF_TO_WORD',
            [uploadedFile.id],
            {},
        );

        this.addRateLimitHeaders(res, req._rateLimitStatus);

        return res.json({
            success: true,
            jobId: job.id,
            status: 'processing',
            statusUrl: `/v1/jobs/${job.id}`,
            downloadUrl: `/v1/jobs/${job.id}/download`,
        });
    }

    // ==================== JOB STATUS ====================

    @Get('jobs/:id')
    @UseGuards(ApiKeyAuthGuard)
    @ApiOperation({ summary: 'Obter status do job' })
    @ApiHeader({ name: 'X-API-Key', required: true })
    async getJobStatus(
        @Request() req: ApiRequest,
        @Response() res: ExpressResponse,
        @Param('id') jobId: string,
    ) {
        const job = await this.jobsService.getJob(jobId, req.team.id);

        if (!job) {
            return res.status(404).json({ error: 'Job não encontrado' });
        }

        this.addRateLimitHeaders(res, req._rateLimitStatus);

        return res.json({
            success: true,
            job: {
                id: job.id,
                type: job.type,
                status: job.status,
                progress: job.progress,
                createdAt: job.queuedAt,
                completedAt: job.completedAt,
                failedAt: job.failedAt, // Assuming failedAt exists in schema? check schema step 315. Yes.
                error: job.error,
                outputFileId: job.outputFileId,
                downloadUrl: job.status === 'COMPLETED' && job.outputFileId ? `/v1/jobs/${job.id}/download` : null,
            },
        });
    }

    @Get('jobs/:id/download')
    @UseGuards(ApiKeyAuthGuard)
    @ApiOperation({ summary: 'Download do resultado' })
    @ApiHeader({ name: 'X-API-Key', required: true })
    async downloadResult(
        @Request() req: ApiRequest,
        @Response() res: ExpressResponse,
        @Param('id') jobId: string,
    ) {
        const job = await this.jobsService.getJob(jobId, req.team.id);

        if (!job || job.status !== 'COMPLETED' || !job.outputFileId) {
            return res.status(404).json({ error: 'Arquivo não disponível' });
        }

        const downloadUrl = await this.filesService.getDownloadLink(job.outputFileId, req.team.id);

        this.addRateLimitHeaders(res, req._rateLimitStatus);

        return res.redirect(downloadUrl);
    }

    private addRateLimitHeaders(res: ExpressResponse, rateLimitStatus?: RateLimitStatus) {
        if (!rateLimitStatus) {
            return;
        }

        res.set('X-RateLimit-Remaining-Minute', rateLimitStatus.minuteRemaining.toString());
        res.set('X-RateLimit-Remaining-Day', rateLimitStatus.dayRemaining.toString());
        res.set('X-RateLimit-Reset', rateLimitStatus.resetAt.toISOString());
    }
}
