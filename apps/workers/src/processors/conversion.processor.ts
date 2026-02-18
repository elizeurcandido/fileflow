import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { Injectable } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import * as sharp from 'sharp';
import { S3Service } from '../services/s3.service';
import { PrismaService } from '../services/prisma.service';
import { JobType, JobStatus, ImageFormat } from '@fileflow/types';
import { fromPath } from 'pdf2pic';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Document, Packer, Paragraph, TextRun } from 'docx';

@Processor('pdf-processing')
@Injectable()
export class ConversionProcessor {
    constructor(
        private s3Service: S3Service,
        private prisma: PrismaService,
    ) { }

    /**
     * Converter PDF para imagens
     */
    @Process(JobType.PDF_TO_IMAGE)
    async handlePdfToImages(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;
        const { format = ImageFormat.PNG, dpi = 300 } = options;
        const tmpDir = os.tmpdir();

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');
            
            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);

            // Salvar PDF temporÃ¡rio
            const tmpPdfPath = path.join(tmpDir, `${jobId}.pdf`);
            fs.writeFileSync(tmpPdfPath, pdfBuffer);

            await job.progress(30);

            // Configurar conversor
            const converter = fromPath(tmpPdfPath, {
                density: dpi,
                format,
                width: 2480,
                height: 3508,
            });

            const pdf = await PDFDocument.load(pdfBuffer);
            const pageCount = pdf.getPageCount();

            const outputFiles = [];

            // Converter cada pÃ¡gina
            for (let i = 1; i <= pageCount; i++) {
                const result = await converter(i, {
                    responseType: 'buffer',
                });

                if (!result.buffer) {
                    throw new Error(`Failed to convert page ${i}`);
                }

                const imageName = `page-${i}.${format}`;
                const { key } = await this.s3Service.uploadFile(
                    result.buffer,
                    imageName,
                    `image/${format}`,
                    teamId,
                );

                const outputFile = await this.prisma.file.create({
                    data: {
                        teamId,
                        userId: job.data.userId,
                        filename: imageName,
                        originalName: imageName,
                        mimeType: `image/${format}`,
                        size: result.buffer.length,
                        s3Key: key,
                        s3Bucket: 'fileflow-files',
                    }
                });

                outputFiles.push(outputFile.id);
                await job.progress(30 + (i / pageCount) * 60);
            }

            // Limpar arquivo temporÃ¡rio
            fs.unlinkSync(tmpPdfPath);

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFiles[0]);

            return { status: 'completed', outputFileIds: outputFiles };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }

    /**
     * Converter imagens para PDF
     */
    @Process(JobType.IMAGE_TO_PDF)
    async handleImagesToPdf(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const files = await this.prisma.file.findMany({
                where: { id: { in: inputFileIds } }
            });
            const pdf = await PDFDocument.create();

            await job.progress(20);

            // Adicionar cada imagem como uma pÃ¡gina
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                const imageBuffer = await this.s3Service.downloadFile(file.s3Key);

                // Processar imagem com sharp para otimizaÃ§Ã£o
                const processedImage = await sharp(imageBuffer)
                    .resize(1240, 1754, { fit: 'inside' })
                    .toBuffer();

                let image;
                if (file.mimeType === 'image/png') {
                    image = await pdf.embedPng(processedImage);
                } else if (file.mimeType === 'image/jpeg' || file.mimeType === 'image/jpg') {
                    image = await pdf.embedJpg(processedImage);
                } else {
                    // Converter para JPEG se nÃ£o for PNG ou JPG
                    const jpegBuffer = await sharp(imageBuffer).jpeg().toBuffer();
                    image = await pdf.embedJpg(jpegBuffer);
                }

                const page = pdf.addPage([image.width, image.height]);
                page.drawImage(image, {
                    x: 0,
                    y: 0,
                    width: image.width,
                    height: image.height,
                });

                await job.progress(20 + (i + 1) / files.length * 60);
            }

            const pdfBytes = await pdf.save();
            const outputName = options.outputName || `images-to-pdf-${Date.now()}.pdf`;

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
     * Converter PDF para Word
     */
    @Process(JobType.PDF_TO_WORD)
    async handlePdfToWord(job: Job) {
        const { jobId, teamId, inputFileIds, options } = job.data;

        try {
            await this.updateJobProgress(jobId, JobStatus.PROCESSING, 10);

            const file = await this.prisma.file.findUnique({ where: { id: inputFileIds[0] } });
            if (!file) throw new Error('File not found');
            
            const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);

            await job.progress(30);

            const pdfParse = require('pdf-parse');
            const parsed = await pdfParse(pdfBuffer);
            const extractedText = typeof parsed?.text === 'string' ? parsed.text : '';

            await job.progress(60);

            const docxBuffer = await this.buildDocxFromText(extractedText);
            const outputName =
                options?.outputName ||
                `${file.originalName.replace(/\.pdf$/i, '') || 'converted'}-${Date.now()}.docx`;

            const { key } = await this.s3Service.uploadFile(
                docxBuffer,
                outputName,
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                teamId,
            );

            const outputFile = await this.prisma.file.create({
                data: {
                    teamId,
                    userId: job.data.userId,
                    filename: outputName,
                    originalName: outputName,
                    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    size: docxBuffer.length,
                    s3Key: key,
                    s3Bucket: 'fileflow-files',
                },
            });

            await this.updateJobProgress(jobId, JobStatus.COMPLETED, 100, outputFile.id);

            return { status: 'completed', outputFileId: outputFile.id };

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            await this.updateJobProgress(jobId, JobStatus.FAILED, 0, undefined, errorMessage);
            throw error;
        }
    }


    private async buildDocxFromText(text: string): Promise<Buffer> {
        const normalized = (text || '').replace(/\r\n/g, '\n').trim();
        const chunks = normalized ? normalized.split(/\n{2,}/) : ['Documento sem texto extraivel'];

        const children = chunks.map((chunk) =>
            new Paragraph({
                children: [new TextRun(chunk.trim())],
                spacing: { after: 200 },
            }),
        );

        const doc = new Document({
            sections: [
                {
                    children,
                },
            ],
        });

        return Packer.toBuffer(doc);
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
