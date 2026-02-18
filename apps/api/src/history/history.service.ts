import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../common/services/s3.service';
import { FilesService } from '../files/files.service';
import { PLAN_LIMITS } from '@fileflow/config';
import { JobType, JobStatus } from '@fileflow/types';

export interface JobHistory {
    id: string;
    tool: JobType;
    status: JobStatus;
    version: number;
    parentJobId?: string;
    createdAt: Date;
    completedAt?: Date;
    expiresAt?: Date;
    inputFiles: string[]; // Array of file IDs
    outputFileId?: string;
    outputFileName?: string;
    outputSize?: number;
    isAvailable: boolean;
    expiresSoon: boolean;
    error?: string;
}

interface HistoryFilters {
    tool?: JobType;
    status?: JobStatus;
    startDate?: Date;
    endDate?: Date;
    page?: number;
    limit?: number;
}

export interface PaginatedHistory {
    jobs: JobHistory[];
    total: number;
    page: number;
    totalPages: number;
}

export interface JobVersion {
    id: string;
    version: number;
    createdAt: Date;
    status: JobStatus;
    isAvailable: boolean;
    expiresSoon: boolean;
}

@Injectable()
export class HistoryService {
    constructor(
        private prisma: PrismaService,
        private s3Service: S3Service,
        private filesService: FilesService,
    ) { }

    /**
     * Listar histórico de jobs com filtros e paginação
     */
    async getHistory(
        teamId: string,
        filters: HistoryFilters = {},
    ): Promise<PaginatedHistory> {
        const {
            tool,
            status,
            startDate,
            endDate,
            page = 1,
            limit = 20,
        } = filters;

        // Build where clause
        const where: any = {
            teamId,
        };

        if (tool) where.type = tool;
        if (status) where.status = status;
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = startDate;
            if (endDate) where.createdAt.lte = endDate;
        }

        const skip = (page - 1) * limit;

        // Execute transactions to get data and count
        const [jobs, total] = await this.prisma.$transaction([
            this.prisma.job.findMany({
                where,
                include: {
                    outputFile: true,
                    inputFiles: true, // Include relation for input files
                },
                orderBy: {
                    queuedAt: 'desc',
                },
                skip,
                take: limit,
            }),
            this.prisma.job.count({ where }),
        ]);

        const jobsWithAvailability: JobHistory[] = jobs.map(job => ({
            id: job.id,
            tool: job.type as JobType,
            status: job.status as JobStatus,
            version: job.version,
            parentJobId: job.parentJobId || undefined,
            createdAt: job.queuedAt,
            completedAt: job.completedAt || undefined,
            expiresAt: job.expiresAt || undefined,
            inputFiles: [],
            outputFileId: job.outputFileId || undefined,
            outputFileName: undefined,
            outputSize: undefined,
            isAvailable: this.checkAvailability(job.expiresAt || undefined),
            expiresSoon: this.checkExpiresSoon(job.expiresAt || undefined),
            error: job.error || undefined,
        }));

        return {
            jobs: jobsWithAvailability,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }

    /**
     * Obter detalhes de um job específico
     */
    async getJobDetails(jobId: string, teamId: string): Promise<JobHistory> {
        const job = await this.prisma.job.findFirst({
            where: { id: jobId, teamId },
            include: {
                outputFile: true,
                inputFiles: true, // Prisma relation
            },
        });

        if (!job) {
            throw new NotFoundException('Job não encontrado');
        }

        const jobWithRelations = job as any;

        return {
            id: job.id,
            tool: job.type as JobType,
            status: job.status as JobStatus,
            version: job.version,
            parentJobId: job.parentJobId || undefined,
            createdAt: job.queuedAt, // Mapped from queuedAt
            completedAt: job.completedAt || undefined,
            expiresAt: job.expiresAt || undefined,
            inputFiles: jobWithRelations.inputFiles.map((f: any) => f.id),
            outputFileId: jobWithRelations.outputFile?.id || undefined,
            outputFileName: jobWithRelations.outputFile?.originalName || undefined,
            outputSize: jobWithRelations.outputFile ? Number(jobWithRelations.outputFile.size) : undefined,
            isAvailable: this.checkAvailability(job.expiresAt),
            expiresSoon: this.checkExpiresSoon(job.expiresAt),
            error: job.error || undefined,
        };
    }

    /**
     * Gerar link de download para arquivo de saída
     */
    async getDownloadLink(
        jobId: string,
        teamId: string,
    ): Promise<{
        downloadUrl: string;
        expiresIn: number;
        fileName: string;
        fileSize: number;
    }> {
        const job = await this.prisma.job.findFirst({
            where: { id: jobId, teamId },
            include: {
                outputFile: true,
            },
        });

        if (!job) {
            throw new NotFoundException('Job não encontrado');
        }

        if (job.status !== JobStatus.COMPLETED) {
            throw new ForbiddenException('Job ainda não foi concluído');
        }

        if (!this.checkAvailability(job.expiresAt)) {
            throw new ForbiddenException('Arquivo expirado. Reprocesse para gerar novamente.');
        }

        if (!job.outputFile) {
            throw new NotFoundException('Arquivo de saída não encontrado');
        }

        // Gerar URL assinada
        const downloadUrl = await this.s3Service.getSignedUrl(
            job.outputFile.s3Key,
            3600, // 1 hora
        );

        return {
            downloadUrl,
            expiresIn: 3600,
            fileName: job.outputFile.originalName,
            fileSize: Number(job.outputFile.size),
        };
    }

    /**
     * Reprocessar um job anterior
     */
    async reprocessJob(
        jobId: string,
        teamId: string,
        userId: string,
        newOptions?: any,
    ): Promise<any> {
        const originalJob = await this.prisma.job.findFirst({
            where: { id: jobId, teamId },
            include: {
                inputFiles: true
            }
        });

        if (!originalJob) {
            throw new NotFoundException('Job original não encontrado');
        }

        // Verificar se arquivos de entrada ainda existem
        // If inputFiles relation is empty, it means no files are associated.
        // If the original job had input files, but the relation is empty, it means they were deleted.
        if (originalJob.inputFiles.length === 0 && originalJob.inputFiles.length > 0) {
            throw new ForbiddenException(
                'Alguns arquivos de entrada não estão mais disponíveis',
            );
        }

        // Determinar próxima versão
        const versions = await this.getVersions(jobId, teamId);
        const nextVersion = versions.length > 0 ? Math.max(...versions.map(v => v.version)) + 1 : 1;

        // Criar novo job baseado no original
        const options = newOptions || originalJob.config; // Assuming 'config' is the field for options in Prisma Job model

        const newJob = await this.filesService.createJob(
            teamId,
            userId,
            originalJob.type as JobType,
            originalJob.inputFiles.map(f => f.id),
            options,
        );

        // Atualizar com informações de versionamento
        await this.prisma.job.update({
            where: { id: newJob.id },
            data: {
                version: nextVersion,
                parentJobId: originalJob.parentJobId || jobId,
            },
        });

        return this.prisma.job.findUnique({ where: { id: newJob.id } });
    }

    /**
     * Listar versões de um job
     */
    async getVersions(jobId: string, teamId: string): Promise<JobVersion[]> {
        const job = await this.prisma.job.findFirst({
            where: { id: jobId, teamId },
        });

        if (!job) {
            throw new NotFoundException('Job não encontrado');
        }

        // Buscar job raiz
        const rootJobId = job.parentJobId || jobId;

        // Buscar todas as versões
        const versions = await this.prisma.job.findMany({
            where: {
                OR: [
                    { id: rootJobId },
                    { parentJobId: rootJobId }
                ]
            },
            orderBy: {
                version: 'asc',
            },
        });

        return versions.map(v => ({
            id: v.id,
            version: v.version,
            createdAt: job.queuedAt,
            status: v.status as JobStatus,
            isAvailable: this.checkAvailability(v.expiresAt),
            expiresSoon: this.checkExpiresSoon(v.expiresAt),
        }));
    }

    /**
     * Deletar job e arquivos associados
     */
    async deleteJob(jobId: string, teamId: string): Promise<void> {
        const job = await this.prisma.job.findFirst({
            where: { id: jobId, teamId },
            include: { outputFile: true },
        });

        if (!job) {
            throw new NotFoundException('Job não encontrado');
        }

        // Deletar arquivo de saída do S3
        if (job.outputFile) {
            try {
                await this.s3Service.deleteFile(job.outputFile.s3Key);
                await this.prisma.file.delete({ where: { id: job.outputFile.id } });
            } catch (error) {
                console.error('Erro ao deletar arquivo:', error);
            }
        }

        // Deletar job
        await this.prisma.job.delete({ where: { id: jobId } });
    }

    /**
     * Helper: Verificar se arquivo está disponível
     */
    private checkAvailability(expiresAt?: Date | null): boolean {
        if (!expiresAt) return true;
        return new Date() < new Date(expiresAt);
    }

    /**
     * Helper: Verificar se expira em breve (< 24h)
     */
    private checkExpiresSoon(expiresAt?: Date | null): boolean {
        if (!expiresAt) return false;
        const now = new Date();
        const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        return new Date(expiresAt) <= twentyFourHoursFromNow;
    }

    /**
     * Calcular data de expiração baseada no plano
     */
    calculateExpiration(plan: string, createdAt: Date = new Date()): Date {
        const retentionDays = PLAN_LIMITS[plan].retentionDays;
        const expiration = new Date(createdAt);
        expiration.setDate(expiration.getDate() + retentionDays);
        return expiration;
    }
}
