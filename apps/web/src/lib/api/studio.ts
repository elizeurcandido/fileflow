import { apiClient } from './client';
import type { PipelineAction } from '@/hooks/usePDFEditor';

interface UploadFileResponse {
    success: boolean;
    file: {
        id: string;
        name: string;
        size: number;
        type: string;
    };
}

interface ProcessStudioResponse {
    success: boolean;
    job: {
        id: string;
        outputFileId: string;
    };
    file: {
        id: string;
        name: string;
        size: number;
    };
}

interface TemplateSummary {
    id: string;
    name: string;
    description?: string;
    actionCount: number;
    isPublic: boolean;
    isMine: boolean;
    createdAt: string;
}

interface TemplatesResponse {
    success: boolean;
    templates: TemplateSummary[];
}

export const studioApi = {
    async upload(file: File) {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.request<UploadFileResponse>('/files/upload', {
            method: 'POST',
            body: formData,
        });
        return response.file;
    },

    async process(fileId: string, actions: PipelineAction[]) {
        return apiClient.post<ProcessStudioResponse>('/studio/process', {
            fileId,
            actions: actions.map((action) => ({
                type: action.type,
                data: action.data,
                description: action.description,
            })),
        });
    },

    async listTemplates() {
        const response = await apiClient.get<TemplatesResponse>('/studio/templates');
        return response.templates;
    },

    async createTemplate(data: {
        name: string;
        description?: string;
        actions: PipelineAction[];
        isPublic?: boolean;
    }) {
        return apiClient.post('/studio/templates', data);
    },

    async deleteTemplate(id: string) {
        return apiClient.delete(`/studio/templates/${id}`);
    },
};
