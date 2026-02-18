import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable } from '@nestjs/common';
import { S3Service } from '../services/s3.service';
import { PrismaService } from '../services/prisma.service';
import { JobType, JobStatus } from '@fileflow/types';
import { createWorker } from 'tesseract.js';
import { PDFDocument } from 'pdf-lib';
import { fromPath } from 'pdf2pic';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

@Processor('pdf-ocr')
@Injectable()
export class OcrProcessor {
    constructor(
        private s3Service: S3Service,
        private prisma: PrismaService,
    ) { }

    /**
     * OCR - Extrair texto de PDF digitalizado
     */
    @Process(JobType.OCR)
    async handleOcr(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { language = 'por' } = options; // português por padrão
        const tmpDir = os.tmpdir();

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 5);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');
            
            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);

            // Salvar PDF temporário
            const tmpPdfPath = path.join(tmpDir, `${jobId}.pdf`);
            fs.writeFileSync(tmpPdfPath, pdfBuffer);

            await job.progress(10);

            // Converter PDF em imagens
            const converter = fromPath(tmpPdfPath, {
                density: 300,
                format: 'png',
            });

            const pdf = await PDFDocument.load(pdfBuffer);
            const pageCount = pdf.getPageCount();

            // Inicializar Tesseract
            const worker = await createWorker(language);

            let fullText = '';

            // Processar cada página
            for (let i = 1; i <= pageCount; i++) {
                await job.progress(10 + (i - 1) / pageCount * 70);

                // Converter página para imagem
                const result = await converter(i, {
                    responseType: 'buffer',
                });

                if (!result.buffer) {
                    throw new Error(`Failed to convert page ${i}`);
                }

                // Executar OCR
                const { data: { text } } = await worker.recognize(result.buffer);
                fullText += `\n\n--- Página ${i} ---\n\n${text}`;

                await job.progress(10 + i / pageCount * 70);
            }

            await worker.terminate();
            fs.unlinkSync(tmpPdfPath);

            await job.progress(85);

            // Salvar resultado como arquivo de texto
            const textBuffer = Buffer.from(fullText, 'utf-8');
            const outputName = options.outputName || `ocr-${file.originalName.replace('.pdf', '.txt')}`;

            const { key } = await this.s3Service.uploadFile(
                textBuffer,
                outputName,
                'text/plain',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'text/plain',
                    size: textBuffer.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                }
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return {
                status: 'completed',
                outputFileId: outputFile.id,
                pagesProcessed: pageCount,
            };
        } catch (error) {
            // Limpar arquivos temporários em caso de erro
            try {
                const tmpPdfPath = path.join(tmpDir, `${jobId}.pdf`);
                if (fs.existsSync(tmpPdfPath)) {
                    fs.unlinkSync(tmpPdfPath);
                }
            } catch (cleanupError) {
                console.error('Erro ao limpar arquivos temporários:', cleanupError);
            }

            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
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
