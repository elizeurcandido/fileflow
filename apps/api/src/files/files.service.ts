import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../common/services/s3.service';
import { ConfigService } from '@nestjs/config';
import { JobType, JobStatus } from '@fileflow/types';
import { PLAN_LIMITS } from '@fileflow/config';
import { File, Job } from '@prisma/client';
import { UploadValidatorService } from '../security/upload-validator.service';
import { MalwareScannerService } from '../security/malware-scanner.service';

interface UploadSubscription {
    plan: keyof typeof PLAN_LIMITS;
}

@Injectable()
export class FilesService {
    constructor(
        private prisma: PrismaService,
        @InjectQueue('pdf-processing') private pdfQueue: Queue,
        @InjectQueue('pdf-ocr') private ocrQueue: Queue,
        private s3Service: S3Service,
        private configService: ConfigService,
        private uploadValidator: UploadValidatorService,
        private malwareScanner: MalwareScannerService,
    ) { }

    /**
     * Upload a file to S3
     */
    async uploadFile(
        file: Express.Multer.File,
        teamId: string,
        userId: string,
        subscription?: UploadSubscription,
    ): Promise<File> {
        const plan = subscription?.plan && PLAN_LIMITS[subscription.plan]
            ? subscription.plan
            : 'FREE';

        // Validate file size
        const maxSize = PLAN_LIMITS[plan].maxFileSize;
        if (file.size > maxSize) {
            throw new BadRequestException(
                `File size exceeds ${maxSize / 1024 / 1024}MB limit for ${plan} plan`,
            );
        }

        // Validate file type
        const allowedTypes = [
            'application/pdf',
            'image/png',
            'image/jpeg',
            'image/webp',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'text/html',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
            throw new BadRequestException('Invalid file type');
        }

        const validation = await this.uploadValidator.validateFile(
            file,
            plan.toLowerCase(),
        );

        if (!validation.valid) {
            throw new BadRequestException(validation.error || 'Invalid file');
        }

        let scanResult: { isInfected: boolean };
        try {
            scanResult = await this.malwareScanner.scanBuffer(
                file.buffer,
                file.originalname,
            );
        } catch {
            throw new ServiceUnavailableException(
                'Malware scan unavailable, upload blocked for security',
            );
        }

        if (scanResult.isInfected) {
            throw new BadRequestException('Malware detected in uploaded file');
        }

        if (validation.hash) {
            const duplicateCheck = await this.uploadValidator.checkDuplicate(
                validation.hash,
                teamId,
                this.prisma,
            );

            if (duplicateCheck.isDuplicate && duplicateCheck.existingFile) {
                return duplicateCheck.existingFile;
            }
        }

        // Upload to S3
        const { key, url } = await this.s3Service.uploadFile(
            file.buffer,
            file.originalname,
            file.mimetype,
            teamId,
        );

        // Save file metadata to database
        const fileRecord = await this.prisma.file.create({
            data: {
                teamId,
                userId,
                filename: file.originalname,
                originalName: file.originalname,
                mimeType: file.mimetype,
                size: file.size,
                s3Key: key,
                s3Bucket: this.configService.get('S3_BUCKET', 'fileflow-files'),
            },
        });

        if (validation.hash) {
            await this.prisma.$executeRaw`
                UPDATE files
                SET "fileHash" = ${validation.hash}
                WHERE id = ${fileRecord.id}
            `;
        }

        return fileRecord;
    }

    /**
     * List files for a team
     */
    async listFiles(teamId: string, page = 1, limit = 20) {
        const safePage = Number.isFinite(page) && page > 0 ? page : 1;
        const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 100) : 20;
        const skip = (safePage - 1) * safeLimit;

        const [items, total] = await Promise.all([
            this.prisma.file.findMany({
                where: {
                    teamId,
                    deletedAt: null,
                },
                orderBy: {
                    uploadedAt: 'desc',
                },
                skip,
                take: safeLimit,
            }),
            this.prisma.file.count({
                where: {
                    teamId,
                    deletedAt: null,
                },
            }),
        ]);

        return {
            files: items.map((file) => ({
                id: file.id,
                filename: file.filename,
                originalName: file.originalName,
                mimeType: file.mimeType,
                size: Number(file.size),
                uploadedAt: file.uploadedAt,
                userId: file.userId,
            })),
            pagination: {
                page: safePage,
                limit: safeLimit,
                total,
                totalPages: Math.ceil(total / safeLimit) || 1,
            },
        };
    }

    /**
     * Create a processing job
     */
    async createJob(
        teamId: string,
        userId: string,
        type: JobType,
        inputFileIds: string[],
        options: any = {},
    ): Promise<Job> {
        // Verify files exist and belong to team
        const files = await this.prisma.file.findMany({
            where: {
                id: { in: inputFileIds },
                teamId,
            },
        });

        if (files.length !== inputFileIds.length) {
            throw new NotFoundException('One or more files not found or do not belong to this team');
        }

        // Create job record
        const job = await this.prisma.job.create({
            data: {
                teamId,
                userId,
                type,
                status: JobStatus.PENDING,
                config: options,
                progress: 0,
                inputFiles: {
                    connect: inputFileIds.map(id => ({ id })),
                },
            },
        });

        // Add to appropriate queue
        const queue = type === JobType.OCR ? this.ocrQueue : this.pdfQueue;

        await queue.add(type, {
            jobId: job.id,
            teamId,
            userId,
            type,
            inputFileIds,
            options,
        }, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
        });

        return job;
    }

    /**
     * Get job status
     */
    async getJobStatus(jobId: string, teamId: string): Promise<Job | null> {
        return this.prisma.job.findFirst({
            where: {
                id: jobId,
                teamId,
            },
            include: {
                inputFiles: true,
                outputFile: true,
            },
        });
    }

    /**
     * Get download link for file
     */
    async getDownloadLink(fileId: string, teamId: string): Promise<string> {
        const file = await this.prisma.file.findFirst({
            where: {
                id: fileId,
                teamId,
            },
        });

        if (!file) {
            throw new NotFoundException('File not found');
        }

        // Generate signed URL valid for 1 hour
        return this.s3Service.getSignedUrl(file.s3Key, 3600);
    }

    /**
     * Update job status
     */
    async updateJobStatus(
        jobId: string,
        status: JobStatus,
        progress: number,
        outputFileId?: string,
        error?: string,
    ): Promise<void> {
        const updateData: any = {
            status,
            progress,
        };

        if (outputFileId) {
            updateData.outputFileId = outputFileId;
        }

        if (error) {
            updateData.error = error;
        }

        if (status === JobStatus.COMPLETED) {
            updateData.completedAt = new Date();
        } else if (status === JobStatus.FAILED) {
            updateData.failedAt = new Date();
        }

        await this.prisma.job.update({
            where: { id: jobId },
            data: updateData,
        });
    }

    /**
     * Get files for cleanup based on retention period
     */
    async getExpiredFiles(planSlug: string): Promise<File[]> {
        const plan = await this.prisma.plan.findUnique({
            where: { slug: planSlug },
        });

        if (!plan) {
            return [];
        }

        const expirationDate = new Date();
        expirationDate.setDate(expirationDate.getDate() - plan.retentionDays);

        return this.prisma.file.findMany({
            where: {
                uploadedAt: {
                    lt: expirationDate,
                },
                team: {
                    subscription: {
                        plan: {
                            slug: planSlug,
                        },
                    },
                },
            },
        });
    }

    /**
     * Delete file
     */
    async deleteFile(fileId: string): Promise<void> {
        const file = await this.prisma.file.findUnique({
            where: { id: fileId },
        });

        if (file) {
            // Delete from S3
            await this.s3Service.deleteFile(file.s3Key);

            // Delete from database
            await this.prisma.file.delete({
                where: { id: fileId },
            });
        }
    }
}
