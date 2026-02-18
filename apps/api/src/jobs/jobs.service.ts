import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { Job, JobStatus, JobType } from '@prisma/client';

@Injectable()
export class JobsService {
    constructor(
        @InjectQueue('pdf-processing') private pdfQueue: Queue,
        @InjectQueue('document-conversion') private docQueue: Queue,
        private prisma: PrismaService,
    ) { }

    async getJob(jobId: string, teamId: string): Promise<Job | null> {
        return this.prisma.job.findFirst({
            where: {
                id: jobId,
                teamId,
            },
            include: {
                inputFiles: true,
                outputFile: true,
                steps: true,
            },
        });
    }

    async createJob(
        teamId: string,
        userId: string,
        type: JobType,
        inputFileIds: string[],
        options: any,
    ): Promise<Job> {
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

        await this.pdfQueue.add(type, {
            jobId: job.id,
            teamId,
            userId,
            type,
            inputFileIds,
            options: options || {},
        }, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
        });

        return job;
    }

    async getUserJobs(userId: string, teamId: string): Promise<Job[]> {
        return this.prisma.job.findMany({
            where: {
                userId,
                teamId,
            },
            include: {
                inputFiles: true,
                outputFile: true,
            },
            orderBy: {
                queuedAt: 'desc',
            },
        });
    }

    async getTeamJobs(teamId: string): Promise<Job[]> {
        return this.prisma.job.findMany({
            where: { teamId },
            include: {
                inputFiles: true,
                outputFile: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
            orderBy: {
                queuedAt: 'desc',
            },
        });
    }
}
