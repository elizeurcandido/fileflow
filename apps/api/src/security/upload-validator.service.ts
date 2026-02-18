import { Injectable, BadRequestException } from '@nestjs/common';
import { File } from '@prisma/client';
import { fileTypeFromBuffer } from 'file-type';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UploadValidatorService {
    private allowedMimeTypes = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/bmp',
        'image/tiff',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
    ];

    /**
     * Validar arquivo completo
     */
    async validateFile(
        file: Express.Multer.File,
        planSlug: string,
    ): Promise<{ valid: boolean; error?: string; hash?: string }> {
        const planLimits = getPlanLimits(planSlug);

        // 1. Validar tamanho
        if (file.size > planLimits.maxFileSize) {
            return {
                valid: false,
                error: `Arquivo muito grande. Limite para plano ${planSlug.toUpperCase()}: ${this.formatBytes(planLimits.maxFileSize)}`,
            };
        }

        // 2. Validar se arquivo não está vazio
        if (file.size === 0) {
            return { valid: false, error: 'Arquivo vazio' };
        }

        // 3. Validar MIME type verificando magic bytes (não confiar no header)
        const fileTypeResult = await fileTypeFromBuffer(file.buffer);

        if (!fileTypeResult) {
            return {
                valid: false,
                error: 'Tipo de arquivo não reconhecido ou inválido',
            };
        }

        // 4. Verificar se tipo é permitido
        if (!this.allowedMimeTypes.includes(fileTypeResult.mime)) {
            return {
                valid: false,
                error: `Tipo de arquivo não permitido: ${fileTypeResult.mime}. Permitidos: PDF, imagens (JPEG, PNG, WEBP, GIF), DOCX`,
            };
        }

        // 5. Verificar se MIME declarado corresponde ao real (detectar spoofing)
        if (file.mimetype !== fileTypeResult.mime) {
            return {
                valid: false,
                error: `Possível arquivo malicioso: MIME declarado (${file.mimetype}) não corresponde ao conteúdo (${fileTypeResult.mime})`,
            };
        }

        // 6. Validações específicas por tipo
        if (fileTypeResult.mime === 'application/pdf') {
            const pdfValidation = this.validatePDF(file.buffer);
            if (!pdfValidation.valid) {
                return pdfValidation;
            }
        }

        // 7. Calcular hash SHA256
        const hash = this.calculateFileHash(file.buffer);

        return { valid: true, hash };
    }

    /**
     * Validar estrutura de PDF
     */
    private validatePDF(buffer: Buffer): { valid: boolean; error?: string } {
        // Verificar header PDF (%PDF-)
        const header = buffer.slice(0, 5).toString('ascii');
        if (!header.startsWith('%PDF-')) {
            return {
                valid: false,
                error: 'PDF inválido: header incorreto',
            };
        }

        // Verificar versão PDF (1.0 a 2.0)
        const version = buffer.slice(5, 8).toString('ascii');
        const versionNumber = parseFloat(version);
        if (isNaN(versionNumber) || versionNumber < 1.0 || versionNumber > 2.0) {
            return {
                valid: false,
                error: 'PDF inválido: versão não suportada',
            };
        }

        // Verificar footer PDF (%%EOF)
        const lastBytes = buffer.slice(-1024).toString('ascii');
        if (!lastBytes.includes('%%EOF')) {
            return {
                valid: false,
                error: 'PDF corrompido: footer não encontrado',
            };
        }

        // Verificar se contém objetos PDF básicos
        const content = buffer.toString('ascii', 0, Math.min(buffer.length, 10000));
        if (!content.includes('obj') || !content.includes('endobj')) {
            return {
                valid: false,
                error: 'PDF inválido: estrutura de objetos ausente',
            };
        }

        return { valid: true };
    }

    /**
     * Calcular hash SHA256 do arquivo
     */
    calculateFileHash(buffer: Buffer): string {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    }

    /**
     * Verificar se arquivo já existe (deduplicação)
     */
    async checkDuplicate(
        hash: string,
        teamId: string,
        prisma: PrismaService,
    ): Promise<{ isDuplicate: boolean; existingFile?: File }> {
        const duplicateRows = await prisma.$queryRaw<Array<{ id: string }>>`
            SELECT id
            FROM files
            WHERE "teamId" = ${teamId}
              AND "fileHash" = ${hash}
              AND "deletedAt" IS NULL
            LIMIT 1
        `;

        const duplicateId = duplicateRows[0]?.id;
        const existingFile = duplicateId
            ? await prisma.file.findUnique({ where: { id: duplicateId } })
            : null;

        return {
            isDuplicate: !!existingFile,
            existingFile: existingFile ?? undefined,
        };
    }

    /**
     * Formatar bytes para leitura humana
     */
    private formatBytes(bytes: number): string {
        if (bytes === 0) return '0 Bytes';

        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    /**
     * Validar nome do arquivo
     */
    validateFilename(filename: string): { valid: boolean; error?: string } {
        // Verificar tamanho do nome
        if (filename.length > 255) {
            return { valid: false, error: 'Nome do arquivo muito longo (máx 255 caracteres)' };
        }

        // Verificar caracteres perigosos
        const dangerousChars = /[<>:"|?*\x00-\x1f]/;
        if (dangerousChars.test(filename)) {
            return { valid: false, error: 'Nome do arquivo contém caracteres inválidos' };
        }

        // Verificar extensões duplas suspeitas (ex: file.pdf.exe)
        const parts = filename.split('.');
        if (parts.length > 2) {
            const executableExts = ['exe', 'bat', 'cmd', 'com', 'scr', 'vbs', 'js'];
            for (let i = 0; i < parts.length - 1; i++) {
                if (executableExts.includes(parts[i].toLowerCase())) {
                    return { valid: false, error: 'Extensão dupla suspeita detectada' };
                }
            }
        }

        return { valid: true };
    }
}

/**
 * Limites por plano
 */
function getPlanLimits(planSlug: string) {
    const limits = {
        free: {
            maxFileSize: 15 * 1024 * 1024, // 15MB
            maxFilesPerDay: 10,
            requiresCaptcha: true,
        },
        pro: {
            maxFileSize: 200 * 1024 * 1024, // 200MB
            maxFilesPerDay: 1000,
            requiresCaptcha: false,
        },
        business: {
            maxFileSize: 500 * 1024 * 1024, // 500MB
            maxFilesPerDay: 999999,
            requiresCaptcha: false,
        },
    };

    return limits[planSlug] || limits.free;
}

export { getPlanLimits };
