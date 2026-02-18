import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PdfTemplate } from '@prisma/client';
import {
    CreateTemplateDto,
    UpdateTemplateDto,
    PipelineAction,
} from '@fileflow/types';

@Injectable()
export class TemplatesService {
    constructor(
        private prisma: PrismaService,
    ) { }

    /**
     * Criar novo template
     */
    async createTemplate(
        userId: string,
        teamId: string,
        plan: string,
        data: CreateTemplateDto,
    ): Promise<PdfTemplate> {
        // Verificar se o plano permite templates
        if (plan === 'FREE') {
            throw new ForbiddenException(
                'Templates são uma funcionalidade exclusiva dos planos PRO e BUSINESS. Faça upgrade para criar templates.',
            );
        }

        // Validar ações
        if (!data.actions || data.actions.length === 0) {
            throw new ForbiddenException('Template deve ter pelo menos uma ação');
        }

        return this.prisma.pdfTemplate.create({
            data: {
                userId,
                teamId,
                name: data.name,
                description: data.description,
                actions: data.actions as any, // Prisma Json handling
                isPublic: data.isPublic || false,
            },
        });
    }

    /**
     * Listar templates do usuário + públicos
     */
    async getTemplates(
        userId: string,
        teamId: string,
    ): Promise<PdfTemplate[]> {
        return this.prisma.pdfTemplate.findMany({
            where: {
                OR: [
                    { userId },
                    { teamId, isPublic: true },
                    { isPublic: true },
                ],
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    /**
     * Obter template por ID
     */
    async getTemplate(
        templateId: string,
        userId: string,
    ): Promise<PdfTemplate> {
        const template = await this.prisma.pdfTemplate.findUnique({
            where: { id: templateId },
        });

        if (!template) {
            throw new NotFoundException('Template não encontrado');
        }

        // Verificar permissão
        if (!template.isPublic && template.userId !== userId) {
            throw new ForbiddenException('Você não tem permissão para acessar este template');
        }

        return template;
    }

    /**
     * Atualizar template
     */
    async updateTemplate(
        templateId: string,
        userId: string,
        data: UpdateTemplateDto,
    ): Promise<PdfTemplate> {
        const template = await this.prisma.pdfTemplate.findFirst({
            where: { id: templateId, userId },
        });

        if (!template) {
            throw new NotFoundException('Template não encontrado ou você não tem permissão');
        }

        return this.prisma.pdfTemplate.update({
            where: { id: templateId },
            data: {
                name: data.name,
                description: data.description,
                actions: data.actions as any,
                isPublic: data.isPublic,
            },
        });
    }

    /**
     * Deletar template
     */
    async deleteTemplate(
        templateId: string,
        userId: string,
    ): Promise<void> {
        const template = await this.prisma.pdfTemplate.findFirst({
            where: { id: templateId, userId },
        });

        if (!template) {
            throw new NotFoundException('Template não encontrado ou você não tem permissão');
        }

        await this.prisma.pdfTemplate.delete({
            where: { id: templateId },
        });
    }

    /**
     * Converter ações do template para opções de job
     */
    convertTemplateToJobOptions(actions: PipelineAction[]): any {
        const options: any = {
            reorder: [],
            rotate: [],
            delete: [],
            crop: [],
        };

        for (const action of actions) {
            switch (action.type) {
                case 'REORDER':
                    if (action.data.fromIndex !== undefined && action.data.toIndex !== undefined) {
                        options.reorder.push({
                            from: action.data.fromIndex,
                            to: action.data.toIndex,
                        });
                    }
                    break;

                case 'ROTATE':
                    if (action.data.pageId && action.data.rotation) {
                        options.rotate.push({
                            pageId: action.data.pageId,
                            degrees: action.data.rotation,
                        });
                    }
                    break;

                case 'DELETE':
                    if (action.data.pageId) {
                        options.delete.push(action.data.pageId);
                    }
                    break;

                case 'CROP':
                    if (action.data.pageId && action.data.cropArea) {
                        options.crop.push({
                            pageId: action.data.pageId,
                            area: action.data.cropArea,
                        });
                    }
                    break;
            }
        }

        return options;
    }

    /**
     * Obter estatísticas de templates
     */
    async getTemplateStats(userId: string): Promise<{
        total: number;
        public: number;
        private: number;
    }> {
        // More efficient to run count queries
        const total = await this.prisma.pdfTemplate.count({
            where: { userId },
        });

        const publicCount = await this.prisma.pdfTemplate.count({
            where: { userId, isPublic: true },
        });

        return {
            total,
            public: publicCount,
            private: total - publicCount,
        };
    }
}
