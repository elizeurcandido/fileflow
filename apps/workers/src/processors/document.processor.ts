import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import * as sharp from 'sharp';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn } from 'child_process';
import { S3Service } from '../services/s3.service';
import { PrismaService } from '../services/prisma.service';
import { JobStatus } from '@fileflow/types';

@Processor('document-conversion')
@Injectable()
export class DocumentProcessor {
    constructor(
        private s3Service: S3Service,
        private prisma: PrismaService,
    ) { }

    private async updateJobProgress(jobId: string, status: JobStatus, progress: number) {
        await this.prisma.job.update({
            where: { id: jobId },
            data: {
                status,
                progress,
                startedAt: new Date(),
            }
        });
    }

    /**
     * Converter DOCX para PDF usando LibreOffice
     */
    @Process('docx-to-pdf')
    async handleDocxToPdf(job: Job) {
        const { jobId, teamId, inputFileIds } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 5);

            const file = await this.prisma.file.findUnique({
                where: { id: inputFileIds[0] }
            });

            if (!file) throw new Error('File not found');

            const inputBuffer = await this.s3Service.downloadFile(file.s3Key);
            await job.progress(50);

            const pdfBytes = await this.convertOfficeBufferToPdf(inputBuffer, 'docx');

            await job.progress(85);

            const outputName = `${file.originalName.replace(/\.[^.]+$/, '')}-converted.pdf`;
            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId ?? file.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.COMPLETED,
                    progress: 100,
                    outputFileId: outputFile.id,
                    completedAt: new Date(),
                }
            });

            return { success: true, outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.FAILED,
                    error: errorMessage,
                    completedAt: new Date(),
                }
            });
            throw error;
        }
    }

    /**
     * Converter XLSX para PDF usando LibreOffice
     */
    @Process('xlsx-to-pdf')
    async handleXlsxToPdf(job: Job) {
        const { jobId, teamId, inputFileIds } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 5);

            const file = await this.prisma.file.findUnique({
                where: { id: inputFileIds[0] }
            });

            if (!file) throw new Error('File not found');

            const inputBuffer = await this.s3Service.downloadFile(file.s3Key);
            await job.progress(50);

            const pdfBytes = await this.convertOfficeBufferToPdf(inputBuffer, 'xlsx');

            const outputName = `${file.originalName.replace(/\.[^.]+$/, '')}-converted.pdf`;
            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId ?? file.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.COMPLETED,
                    progress: 100,
                    outputFileId: outputFile.id,
                    completedAt: new Date(),
                }
            });

            return { success: true, outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.FAILED,
                    error: errorMessage,
                    completedAt: new Date(),
                }
            });
            throw error;
        }
    }

    /**
     * Converter images para PDF
     */
    @Process('images-to-pdf')
    async handleImagesToPdf(job: Job) {
        const { jobId, teamId, inputFileIds } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const files = await this.prisma.file.findMany({
                where: { id: { in: inputFileIds } }
            });

            const pdfDoc = await PDFDocument.create();

            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const imageBuffer = await this.s3Service.downloadFile(file.s3Key);

                const embeddable = await sharp(imageBuffer)
                    .resize(2480, 3508, { fit: 'contain', background: { r: 255, g: 255, b: 255 } })
                    .toBuffer();

                const image = await pdfDoc.embedPng(embeddable);
                const page = pdfDoc.addPage([2480, 3508]);
                page.drawImage(image, { x: 0, y: 0, width: 2480, height: 3508 });

                await job.progress(10 + (i + 1) / files.length * 80);
            }

            const pdfBytes = await pdfDoc.save();

            const outputName = `images-to-pdf-${Date.now()}.pdf`;
            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId ?? files[0]?.userId ?? 'system',
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.COMPLETED,
                    progress: 100,
                    outputFileId: outputFile.id,
                    completedAt: new Date(),
                }
            });

            return { success: true, outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.FAILED,
                    error: errorMessage,
                    completedAt: new Date(),
                }
            });
            throw error;
        }
    }

    /**
     * Converter HTML para PDF usando LibreOffice
     */
    @Process('html-to-pdf')
    async handleHtmlToPdf(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            let inputBuffer: Buffer;
            let inputExtension: 'html' | 'htm' = 'html';
            let baseName = `html-converted-${Date.now()}`;
            let userId = job.data.userId ?? 'system';

            if (Array.isArray(inputFileIds) && inputFileIds.length > 0) {
                const file = await this.prisma.file.findUnique({
                    where: { id: inputFileIds[0] },
                });

                if (!file) throw new Error('File not found');

                inputBuffer = await this.s3Service.downloadFile(file.s3Key);
                baseName = file.originalName.replace(/\.[^.]+$/, '');
                userId = job.data.userId ?? file.userId;
                inputExtension = file.originalName.toLowerCase().endsWith('.htm') ? 'htm' : 'html';
            } else if (typeof options?.html === 'string' && options.html.trim().length > 0) {
                inputBuffer = Buffer.from(options.html, 'utf-8');
            } else {
                throw new Error('Nenhum arquivo HTML de entrada informado');
            }

            await job.progress(50);

            const pdfBytes = await this.convertOfficeBufferToPdf(inputBuffer, inputExtension);

            const outputName = `${baseName}-converted.pdf`;
            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.COMPLETED,
                    progress: 100,
                    outputFileId: outputFile.id,
                    completedAt: new Date(),
                }
            });

            return { success: true, outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.prisma.job.update({
                where: { id: jobId },
                data: {
                    status: JobStatus.FAILED,
                    error: errorMessage,
                    completedAt: new Date(),
                }
            });
            throw error;
        }
    }

    private async convertOfficeBufferToPdf(inputBuffer: Buffer, inputExtension: string): Promise<Buffer> {
        const sofficeBinary = await this.resolveBinary(['soffice', 'libreoffice']);
        const token = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const inputPath = path.join(os.tmpdir(), `ff-office-in-${token}.${inputExtension}`);
        const outputDir = path.join(os.tmpdir(), `ff-office-out-${token}`);
        const outputPath = path.join(outputDir, `ff-office-in-${token}.pdf`);

        fs.writeFileSync(inputPath, inputBuffer);
        fs.mkdirSync(outputDir, { recursive: true });

        try {
            await this.runCommand(sofficeBinary, [
                '--headless',
                '--nologo',
                '--nofirststartwizard',
                '--nolockcheck',
                '--convert-to',
                'pdf',
                '--outdir',
                outputDir,
                inputPath,
            ]);

            if (!fs.existsSync(outputPath)) {
                throw new Error('Arquivo PDF nao foi gerado pelo LibreOffice');
            }

            return fs.readFileSync(outputPath);
        } finally {
            [inputPath, outputPath].forEach((p) => {
                if (fs.existsSync(p)) {
                    fs.unlinkSync(p);
                }
            });

            if (fs.existsSync(outputDir)) {
                fs.rmSync(outputDir, { recursive: true, force: true });
            }
        }
    }

    private async resolveBinary(candidates: string[]): Promise<string> {
        for (const candidate of candidates) {
            try {
                await this.runCommand(candidate, ['--version']);
                return candidate;
            } catch {
                // try next candidate
            }
        }

        throw new Error(`Binary nao encontrado. Tentativas: ${candidates.join(', ')}`);
    }

    private async runCommand(command: string, args: string[]): Promise<void> {
        await new Promise<void>((resolve, reject) => {
            const child = spawn(command, args);
            let stderr = '';

            child.stderr.on('data', (chunk) => {
                stderr += chunk.toString();
            });

            child.on('error', reject);
            child.on('close', (code) => {
                if (code === 0) {
                    resolve();
                    return;
                }
                reject(new Error(stderr || `Comando falhou: ${command} ${args.join(' ')}`));
            });
        });
    }
}
