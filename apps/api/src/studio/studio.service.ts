import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../common/services/s3.service';
import { FilesService } from '../files/files.service';
import { TemplatesService } from './templates.service';
import {
    ProcessStudioDto,
    PipelineAction,
    StudioActionType,
    JobType,
    JobStatus,
} from '@fileflow/types';
import { PDFDocument, degrees } from 'pdf-lib';

@Injectable()
export class StudioService {
    constructor(
        private prisma: PrismaService,
        private configService: ConfigService,
        private s3Service: S3Service,
        private filesService: FilesService,
        private templatesService: TemplatesService,
    ) { }

    /**
     * Processar ações do studio em um PDF
     */
    async processStudioActions(
        teamId: string,
        userId: string,
        data: ProcessStudioDto,
    ): Promise<any> {
        // Buscar arquivo original
        const file = await this.prisma.file.findFirst({
            where: { id: data.fileId, teamId },
        });

        if (!file) {
            throw new BadRequestException('Arquivo não encontrado');
        }

        // Download do PDF do S3
        const pdfBuffer = await this.s3Service.downloadFile(file.s3Key);
        const pdfDoc = await PDFDocument.load(pdfBuffer);

        // Aplicar ações na ordem
        const processedDoc = await this.applyActions(pdfDoc, data.actions);

        // Salvar PDF processado
        const processedBytes = await processedDoc.save();
        const outputName = `edited-${file.originalName}`;

        const { key } = await this.s3Service.uploadFile(
            Buffer.from(processedBytes),
            outputName,
            'application/pdf',
            teamId,
        );

        // Criar registro de arquivo
        const outputFile = await this.prisma.file.create({
            data: {
                teamId,
                userId,
                filename: outputName,
                originalName: outputName,
                mimeType: 'application/pdf',
                size: BigInt(processedBytes.length),
                s3Key: key,
                s3Bucket: this.configService.get('S3_BUCKET', 'fileflow-files'),
            },
        });

        // Criar job para rastreamento
        const job = await this.prisma.job.create({
            data: {
                teamId,
                userId,
                type: JobType.STUDIO_PROCESS, // Enum value for studio
                status: JobStatus.COMPLETED,
                progress: 100,
                config: { actions: data.actions as any },
                completedAt: new Date(),
                inputFiles: {
                    connect: [{ id: data.fileId }],
                },
                outputFileId: outputFile.id,
            },
        });

        return {
            success: true,
            job: {
                id: job.id,
                outputFileId: outputFile.id,
            },
            file: {
                id: outputFile.id,
                name: outputFile.originalName,
                size: Number(outputFile.size),
            },
        };
    }

    /**
     * Aplicar template a um PDF
     */
    async applyTemplate(
        teamId: string,
        userId: string,
        fileId: string,
        templateId: string,
    ): Promise<any> {
        const template = await this.templatesService.getTemplate(templateId, userId);

        return this.processStudioActions(teamId, userId, {
            fileId,
            actions: template.actions as any,
        });
    }

    /**
     * Aplicar lista de ações ao PDF
     */
    private async applyActions(
        pdfDoc: PDFDocument,
        actions: PipelineAction[],
    ): Promise<PDFDocument> {
        let workingDoc = pdfDoc;
        const pageMap = new Map<string, number>();

        // Criar mapa de IDs de página para índices
        for (let i = 0; i < workingDoc.getPageCount(); i++) {
            pageMap.set(`page-${i + 1}`, i);
        }

        // Processar ações em ordem
        for (const action of actions) {
            switch (action.type) {
                case StudioActionType.REORDER:
                    if (action.data.fromIndex !== undefined && action.data.toIndex !== undefined) {
                        workingDoc = await this.reorderPages(
                            workingDoc,
                            action.data.fromIndex,
                            action.data.toIndex,
                        );
                    }
                    break;

                case StudioActionType.ROTATE:
                    if (action.data.pageId && action.data.rotation) {
                        const pageIndex = pageMap.get(action.data.pageId);
                        if (pageIndex !== undefined) {
                            this.rotatePage(workingDoc, pageIndex, action.data.rotation);
                        }
                    }
                    break;

                case StudioActionType.DELETE:
                    if (action.data.pageId) {
                        const pageIndex = pageMap.get(action.data.pageId);
                        if (pageIndex !== undefined) {
                            workingDoc = await this.deletePage(workingDoc, pageIndex);
                        }
                    }
                    break;

                case StudioActionType.CROP:
                    if (action.data.pageId && action.data.cropArea) {
                        const pageIndex = pageMap.get(action.data.pageId);
                        if (pageIndex !== undefined) {
                            this.cropPage(workingDoc, pageIndex, action.data.cropArea);
                        }
                    }
                    break;
            }
        }

        return workingDoc;
    }

    /**
     * Reordenar páginas
     */
    private async reorderPages(
        pdfDoc: PDFDocument,
        fromIndex: number,
        toIndex: number,
    ): Promise<PDFDocument> {
        const newDoc = await PDFDocument.create();
        const pageCount = pdfDoc.getPageCount();
        const indices = Array.from({ length: pageCount }, (_, i) => i);

        // Mover índice
        const [moved] = indices.splice(fromIndex, 1);
        indices.splice(toIndex, 0, moved);

        // Copiar páginas na nova ordem
        const copiedPages = await newDoc.copyPages(pdfDoc, indices);
        copiedPages.forEach(page => newDoc.addPage(page));

        return newDoc;
    }

    /**
     * Girar página
     */
    private rotatePage(pdfDoc: PDFDocument, pageIndex: number, rotation: number): void {
        const page = pdfDoc.getPage(pageIndex);
        const currentRotation = page.getRotation().angle;
        page.setRotation(degrees((currentRotation + rotation) % 360));
    }

    /**
     * Deletar página
     */
    private async deletePage(pdfDoc: PDFDocument, pageIndex: number): Promise<PDFDocument> {
        const newDoc = await PDFDocument.create();
        const pageCount = pdfDoc.getPageCount();
        const indices = Array.from({ length: pageCount }, (_, i) => i).filter(i => i !== pageIndex);

        const copiedPages = await newDoc.copyPages(pdfDoc, indices);
        copiedPages.forEach(page => newDoc.addPage(page));

        return newDoc;
    }

    /**
     * Cortar página (crop usando MediaBox e CropBox)
     */
    private cropPage(
        pdfDoc: PDFDocument,
        pageIndex: number,
        cropArea: { x: number; y: number; width: number; height: number },
    ): void {
        const page = pdfDoc.getPage(pageIndex);
        const { width: pageWidth, height: pageHeight } = page.getSize();

        // Converter coordenadas relativas (0-1) para absolutas se necessário
        const x = cropArea.x < 1 ? cropArea.x * pageWidth : cropArea.x;
        const y = cropArea.y < 1 ? cropArea.y * pageHeight : cropArea.y;
        const width = cropArea.width < 1 ? cropArea.width * pageWidth : cropArea.width;
        const height = cropArea.height < 1 ? cropArea.height * pageHeight : cropArea.height;

        // PDF usa sistema de coordenadas bottom-left
        // Converter de top-left (UI) para bottom-left (PDF)
        const pdfY = pageHeight - y - height;

        // Definir MediaBox (área visível da página)
        page.setMediaBox(x, pdfY, x + width, pdfY + height);

        // Também definir CropBox para garantir compatibilidade
        page.setCropBox(x, pdfY, x + width, pdfY + height);
    }
}
