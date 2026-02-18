import { JobType } from './index';

// ============================================================================
// FileFlow Studio Types
// ============================================================================

export interface Page {
    id: string;
    pageNumber: number;
    thumbnail: string; // base64 or URL
    rotation: 0 | 90 | 180 | 270;
    cropArea?: CropArea;
    isDeleted: boolean;
}

export interface CropArea {
    x: number;
    y: number;
    width: number;
    height: number;
}

export enum StudioActionType {
    REORDER = 'REORDER',
    ROTATE = 'ROTATE',
    DELETE = 'DELETE',
    CROP = 'CROP',
    RESTORE = 'RESTORE',
}

export interface PipelineAction {
    id: string;
    type: StudioActionType;
    timestamp: Date;
    data: {
        pageId?: string;
        pageIds?: string[];
        rotation?: number;
        cropArea?: CropArea;
        fromIndex?: number;
        toIndex?: number;
    };
    description: string;
}

export interface Pipeline {
    actions: PipelineAction[];
    currentIndex: number; // Para undo/redo
}

export interface PdfTemplate {
    id: string;
    name: string;
    description?: string;
    actions: PipelineAction[];
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    tenantId: string;
    isPublic: boolean;
}

// DTOs
export interface CreateTemplateDto {
    name: string;
    description?: string;
    actions: PipelineAction[];
    isPublic?: boolean;
}

export interface UpdateTemplateDto {
    name?: string;
    description?: string;
    actions?: PipelineAction[];
    isPublic?: boolean;
}

export interface ProcessStudioDto {
    fileId: string;
    actions: PipelineAction[];
}

export interface ApplyTemplateDto {
    fileId: string;
    templateId: string;
}
