import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable } from '@nestjs/common';
import { PDFDocument, degrees } from 'pdf-lib';
import { S3Service } from '../services/s3.service';
import { PrismaService } from '../services/prisma.service';
import { JobType, JobStatus, CompressionLevel } from '@fileflow/types';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawn } from 'child_process';

@Processor('pdf-processing')
@Injectable()
export class PdfProcessor {
    constructor(
        private s3Service: S3Service,
        private prisma: PrismaService,
    ) { }

    /**
     * Merge mÃºltiplos PDFs em um Ãºnico arquivo
     */
    @Process(JobType.PDF_MERGE)
    async handleMerge(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            // Buscar arquivos no banco
            const files = await this.prisma.file.findMany({
                where: { id: { in: inputFileIds } }
            });

            // Criar PDF de destino
            const mergedPdf = await PDFDocument.create();

            await job.progress(30);

            // Download e merge de cada PDF
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);
                const pdf = await PDFDocument.load(pdfBuffer);

                const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
                copiedPages.forEach((page) => mergedPdf.addPage(page));

                await job.progress(30 + (i + 1) / files.length * 50);
            }

            // Salvar PDF mesclado
            const mergedBytes = await mergedPdf.save();
            await job.progress(85);

            // Upload para S3
            const outputName = options.outputName || `merged-${Date.now()}.pdf`;
            const { key } = await this.s3Service.uploadFile(
                Buffer.from(mergedBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            // Criar registro de arquivo de saÃ­da
            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: mergedBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return { status: 'completed', outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Dividir PDF em pÃ¡ginas ou intervalos
     */
    @Process(JobType.PDF_SPLIT)
    async handleSplit(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { pages, splitAll } = options;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');

            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);
            const pdf = await PDFDocument.load(pdfBuffer);

            await job.progress(30);

            const outputFiles = [];

            if (splitAll) {
                // Dividir cada pÃ¡gina em arquivo separado
                for (let i = 0; i < pdf.getPageCount(); i++) {
                    const newPdf = await PDFDocument.create();
                    const [copiedPage] = await newPdf.copyPages(pdf, [i]);
                    newPdf.addPage(copiedPage);

                    const pdfBytes = await newPdf.save();
                    const outputName = `page-${i + 1}.pdf`;

                    const { key } = await this.s3Service.uploadFile(
                        Buffer.from(pdfBytes),
                        outputName,
                        'application/pdf',
                        teamId,
                    );

                    const outputFile = await this.prisma.file.create({
                        data: {
                            teamId,
                            userId: job.data.userId,
                            filename: outputName,
                            originalName: outputName,
                            mimeType: 'application/pdf',
                            size: pdfBytes.length,
                            s3Key: key,
                            s3Bucket: 'fileflow-files',
                        }
                    });

                    outputFiles.push(outputFile.id);
                    await job.progress(30 + (i + 1) / pdf.getPageCount() * 60);
                }
            } else if (pages && Array.isArray(pages)) {
                // Extrair pÃ¡ginas especÃ­ficas
                const newPdf = await PDFDocument.create();
                const copiedPages = await newPdf.copyPages(pdf, pages);
                copiedPages.forEach((page) => newPdf.addPage(page));

                const pdfBytes = await newPdf.save();
                const outputName = options.outputName || `extracted-pages.pdf`;

                const { key } = await this.s3Service.uploadFile(
                    Buffer.from(pdfBytes),
                    outputName,
                    'application/pdf',
                    teamId,
                );

                const outputFile = await this.prisma.file.create({
                    data: {
                        teamId,
                        userId: job.data.userId,
                        filename: outputName,
                        originalName: outputName,
                        mimeType: 'application/pdf',
                        size: pdfBytes.length,
                        s3Key: key,
                        s3Bucket: 'fileflow-files',
                    }
                });

                outputFiles.push(outputFile.id);
            }

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFiles[0]);

            return { status: 'completed', outputFileIds: outputFiles };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Compactar PDF (3 nÃ­veis)
     */
    @Process(JobType.PDF_COMPRESS)
    async handleCompress(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { level = CompressionLevel.MEDIUM } = options;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');

            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);

            await job.progress(30);

            // Carregar PDF
            // Compressao real com Ghostscript quando disponivel
            const pdfBytes = await this.compressPdf(pdfBuffer, level);
            await job.progress(70);
            const outputName = options.outputName || `compressed-${file.originalName}`;

            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return {
                status: 'completed',
                outputFileId: outputFile.id,
                compressionRatio: (Number(file.size) / pdfBytes.length).toFixed(2),
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Reorganizar pÃ¡ginas do PDF
     */
    @Process(JobType.REORDER_PAGES)
    async handleReorder(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { pageOrder } = options; // [2, 0, 1, 3]

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');

            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);
            const pdf = await PDFDocument.load(pdfBuffer);

            await job.progress(30);

            const newPdf = await PDFDocument.create();
            const copiedPages = await newPdf.copyPages(pdf, pageOrder);
            copiedPages.forEach((page) => newPdf.addPage(page));

            await job.progress(70);

            const pdfBytes = await newPdf.save();
            const outputName = options.outputName || `reordered-${file.originalName}`;

            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return { status: 'completed', outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Girar pÃ¡ginas especÃ­ficas
     */
    @Process(JobType.ROTATE_PAGES)
    async handleRotate(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { pageNumbers, rotation } = options; // pageNumbers: [0, 1], rotation: 90

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');

            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);
            const pdf = await PDFDocument.load(pdfBuffer);

            await job.progress(30);

            // Rotar pÃ¡ginas especÃ­ficas
            pageNumbers.forEach((pageNum: number) => {
                if (pageNum < pdf.getPageCount()) {
                    const page = pdf.getPage(pageNum);
                    page.setRotation(degrees(rotation));
                }
            });

            await job.progress(70);

            const pdfBytes = await pdf.save();
            const outputName = options.outputName || `rotated-${file.originalName}`;

            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return { status: 'completed', outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Proteger PDF com senha
     */
    @Process(JobType.PROTECT_PDF)
    async handleProtectPdf(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { password, userPassword, ownerPassword } = options;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');

            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);
            const userPwd = userPassword || password;
            const ownerPwd = ownerPassword || password;

            if (!userPwd || !ownerPwd) {
                throw new Error('Senha obrigatoria para proteger PDF');
            }

            const pdfBytes = await this.protectPdf(pdfBuffer, userPwd, ownerPwd);

            const outputName = options.outputName || `protected-${file.originalName}`;

            const { key } = await this.s3Service.uploadFile(
                Buffer.from(pdfBytes),
                outputName,
                'application/pdf',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/pdf',
                    size: pdfBytes.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return { status: 'completed', outputFileId: outputFile.id };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Helper: Comprimir PDF baseado no nivel
     */
    private async compressPdf(inputBuffer: Buffer, level: CompressionLevel): Promise<Buffer> {
        const tmpDir = os.tmpdir();
        const token = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const inputPath = path.join(tmpDir, `compress-in-${token}.pdf`);
        const outputPath = path.join(tmpDir, `compress-out-${token}.pdf`);

        fs.writeFileSync(inputPath, inputBuffer);

        try {
            const gsBinary = await this.resolveBinary(['gswin64c', 'gswin32c', 'gs']);
            const profileMap = {
                [CompressionLevel.LOW]: '/prepress',
                [CompressionLevel.MEDIUM]: '/ebook',
                [CompressionLevel.HIGH]: '/screen',
            } as const;

            await this.runCommand(gsBinary, [
                '-sDEVICE=pdfwrite',
                '-dCompatibilityLevel=1.4',
                `-dPDFSETTINGS=${profileMap[level] || '/ebook'}` ,
                '-dNOPAUSE',
                '-dQUIET',
                '-dBATCH',
                `-sOutputFile=${outputPath}`,
                inputPath,
            ]);

            return fs.readFileSync(outputPath);
        } catch {
            // Fallback puramente em JS: reduz overhead estrutural quando Ghostscript nao existe.
            const pdf = await PDFDocument.load(inputBuffer);
            const bytes = await pdf.save({ useObjectStreams: true });
            return Buffer.from(bytes);
        } finally {
            [inputPath, outputPath].forEach((p) => {
                if (fs.existsSync(p)) {
                    fs.unlinkSync(p);
                }
            });
        }
    }

    private async protectPdf(inputBuffer: Buffer, userPwd: string, ownerPwd: string): Promise<Buffer> {
        const tmpDir = os.tmpdir();
        const token = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const inputPath = path.join(tmpDir, `protect-in-${token}.pdf`);
        const outputPath = path.join(tmpDir, `protect-out-${token}.pdf`);

        fs.writeFileSync(inputPath, inputBuffer);

        try {
            const qpdfBinary = await this.resolveBinary(['qpdf']);
            await this.runCommand(qpdfBinary, [
                '--encrypt',
                userPwd,
                ownerPwd,
                '256',
                '--',
                inputPath,
                outputPath,
            ]);

            return fs.readFileSync(outputPath);
        } catch {
            throw new Error('Protecao de PDF requer qpdf instalado no worker (comando qpdf)');
        } finally {
            [inputPath, outputPath].forEach((p) => {
                if (fs.existsSync(p)) {
                    fs.unlinkSync(p);
                }
            });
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

    /**
     * Helper: Atualizar progresso do job
     */
    private async updateJobProgress(
        jobId: string,
        status: JobStatus,
        progress: number,
        outputFileId?: string,
        error?: string,
    ): Promise<void> {
        const updates: any = { status, progress };

        if (outputFileId) {
            updates.outputFileId = outputFileId;
        }

        if (error) {
            updates.error = error;
        }

        if (status === JobStatus.COMPLETED || status === JobStatus.FAILED) {
            updates.completedAt = new Date();
        }

        await this.prisma.job.update({
            where: { id: jobId },
            data: updates,
        });
    }
}
