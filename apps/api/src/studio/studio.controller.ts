import {
    Controller,
    Get,
    Post,
    Put,
    Delete,
    Param,
    Body,
    UseGuards,
    Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TemplatesService } from './templates.service';
import { StudioService } from './studio.service';
import {
    CreateTemplateDto,
    UpdateTemplateDto,
    ProcessStudioDto,
} from '@fileflow/types';

@ApiTags('studio')
@Controller('studio')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class StudioController {
    constructor(
        private templatesService: TemplatesService,
        private studioService: StudioService,
    ) { }

    /**
     * Processar ações do studio em um PDF
     */
    @Post('process')
    @ApiOperation({ summary: 'Processar ações do studio em PDF' })
    async processStudio(
        @Body() body: ProcessStudioDto,
        @Request() req,
    ) {
        const result = await this.studioService.processStudioActions(
            req.user.teamId,
            req.user.userId,
            body,
        );

        return result;
    }

    /**
     * Criar template
     */
    @Post('templates')
    @ApiOperation({ summary: 'Criar template de pipeline' })
    async createTemplate(
        @Body() body: CreateTemplateDto,
        @Request() req,
    ) {
        const template = await this.templatesService.createTemplate(
            req.user.userId,
            req.user.teamId,
            req.user.subscription.plan,
            body,
        );

        return {
            success: true,
            template: {
                id: template.id,
                name: template.name,
                description: template.description,
                actionCount: (template.actions as any)?.length || 0,
                isPublic: template.isPublic,
            },
        };
    }

    /**
     * Listar templates
     */
    @Get('templates')
    @ApiOperation({ summary: 'Listar templates do usuário e públicos' })
    async getTemplates(@Request() req) {
        const templates = await this.templatesService.getTemplates(
            req.user.userId,
            req.user.teamId,
        );

        return {
            success: true,
            templates: templates.map(t => ({
                id: t.id,
                name: t.name,
                description: t.description,
                actionCount: (t.actions as any)?.length || 0,
                isPublic: t.isPublic,
                isMine: t.userId === req.user.userId,
                createdAt: t.createdAt,
            })),
        };
    }

    /**
     * Obter template por ID
     */
    @Get('templates/:id')
    @ApiOperation({ summary: 'Obter template por ID' })
    async getTemplate(
        @Param('id') templateId: string,
        @Request() req,
    ) {
        const template = await this.templatesService.getTemplate(
            templateId,
            req.user.userId,
        );

        return {
            success: true,
            template,
        };
    }

    /**
     * Atualizar template
     */
    @Put('templates/:id')
    @ApiOperation({ summary: 'Atualizar template' })
    async updateTemplate(
        @Param('id') templateId: string,
        @Body() body: UpdateTemplateDto,
        @Request() req,
    ) {
        const template = await this.templatesService.updateTemplate(
            templateId,
            req.user.userId,
            body,
        );

        return {
            success: true,
            template,
        };
    }

    /**
     * Deletar template
     */
    @Delete('templates/:id')
    @ApiOperation({ summary: 'Deletar template' })
    async deleteTemplate(
        @Param('id') templateId: string,
        @Request() req,
    ) {
        await this.templatesService.deleteTemplate(templateId, req.user.userId);

        return {
            success: true,
            message: 'Template deletado com sucesso',
        };
    }

    /**
     * Aplicar template a um PDF
     */
    @Post('templates/:id/apply')
    @ApiOperation({ summary: 'Aplicar template a um PDF' })
    async applyTemplate(
        @Param('id') templateId: string,
        @Body() body: { fileId: string },
        @Request() req,
    ) {
        const result = await this.studioService.applyTemplate(
            req.user.teamId,
            req.user.userId,
            body.fileId,
            templateId,
        );

        return result;
    }

    /**
     * Estatísticas de templates
     */
    @Get('templates/stats/summary')
    @ApiOperation({ summary: 'Obter estatísticas de templates' })
    async getTemplateStats(@Request() req) {
        const stats = await this.templatesService.getTemplateStats(req.user.userId);

        return {
            success: true,
            stats,
        };
    }
}
