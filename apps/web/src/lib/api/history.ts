import { apiClient } from './client';

export type HistoryJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELED';
export type HistoryJobTool = 'COMPRESS' | 'MERGE' | 'SPLIT' | 'CONVERT' | 'OCR' | 'STUDIO_PROCESS';

export interface HistoryJob {
    id: string;
    tool: HistoryJobTool;
    status: HistoryJobStatus;
    version: number;
    parentJobId?: string;
    createdAt: string;
    completedAt?: string;
    expiresAt?: string;
    outputFileId?: string;
    outputFileName?: string;
    outputSize?: number;
    isAvailable: boolean;
    expiresSoon: boolean;
    error?: string;
}

export interface HistoryPagination {
    jobs: HistoryJob[];
    total: number;
    page: number;
    totalPages: number;
}

interface HistoryResponse {
    success: boolean;
    data: HistoryPagination;
}

interface DownloadResponse {
    success: boolean;
    data: {
        downloadUrl: string;
        expiresIn: number;
        fileName: string;
        fileSize: number;
    };
}

interface ReprocessResponse {
    success: boolean;
    message: string;
    data: {
        jobId: string;
        parentJobId?: string;
        version: number;
        status: HistoryJobStatus;
    };
}

export const historyApi = {
    async list(params: {
        page?: number;
        limit?: number;
        status?: HistoryJobStatus;
        tool?: HistoryJobTool;
    } = {}) {
        const search = new URLSearchParams();
        if (params.page) search.set('page', String(params.page));
        if (params.limit) search.set('limit', String(params.limit));
        if (params.status) search.set('status', params.status);
        if (params.tool) search.set('tool', params.tool);

        const query = search.toString();
        const response = await apiClient.get<HistoryResponse>(`/history${query ? `?${query}` : ''}`);
        return response.data;
    },

    async getDownloadLink(jobId: string) {
        const response = await apiClient.get<DownloadResponse>(`/history/${jobId}/download`);
        return response.data;
    },

    async reprocess(jobId: string) {
        const response = await apiClient.post<ReprocessResponse>(`/history/${jobId}/reprocess`, {});
        return response.data;
    },
};
