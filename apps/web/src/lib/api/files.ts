import { apiClient } from './client';

export interface FileListItem {
    id: string;
    filename: string;
    originalName: string;
    mimeType: string;
    size: number;
    uploadedAt: string;
    userId: string;
}

export interface FilesPagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

interface ListFilesApiResponse {
    success: boolean;
    data: {
        files: FileListItem[];
        pagination: FilesPagination;
    };
}

interface UploadFileResponse {
    success: boolean;
    file: {
        id: string;
        name: string;
        size: number;
        type: string;
    };
}

interface CreateJobResponse {
    success: boolean;
    job: {
        id: string;
        type: string;
        status: string;
        progress: number;
    };
}

interface GetJobStatusResponse {
    success: boolean;
    job: {
        id: string;
        type: string;
        status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELED';
        progress: number;
        error?: string;
        outputFileId?: string | null;
        createdAt: string;
        completedAt?: string;
    };
}

export const filesApi = {
    async upload(file: File) {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.request<UploadFileResponse>('/files/upload', {
            method: 'POST',
            body: formData,
        });
        return response.file;
    },

    async list(page = 1, limit = 20) {
        const response = await apiClient.get<ListFilesApiResponse>(
            `/files?page=${page}&limit=${limit}`,
        );

        return response.data;
    },

    async getDownloadLink(fileId: string) {
        const response = await apiClient.get<{ success: boolean; downloadUrl: string }>(
            `/files/${fileId}/download`,
        );

        return response.downloadUrl;
    },

    async createProcessingJob(type: string, inputFiles: string[], options?: Record<string, unknown>) {
        const response = await apiClient.post<CreateJobResponse>('/files/process', {
            type,
            inputFiles,
            options: options || {},
        });
        return response.job;
    },

    async getJobStatus(jobId: string) {
        const response = await apiClient.get<GetJobStatusResponse>(`/files/jobs/${jobId}`);
        return response.job;
    },
};
