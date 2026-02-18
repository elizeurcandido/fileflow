import { apiClient } from './client';

export interface ApiKey {
    id: string;
    name: string;
    keyPreview: string;
    rateLimitPerMinute: number;
    rateLimitPerDay: number;
    lastUsedAt?: string;
    createdAt: string;
    isActive: boolean;
}

interface ApiKeysResponse {
    data: ApiKey[];
}

interface CreateApiKeyResponse {
    data: {
        apiKey: ApiKey;
        temporaryFullKey: string;
    };
    message: string;
}

interface UsageEntry {
    date: string;
    total_requests: number;
    successful_requests: number;
    failed_requests: number;
    rate_limited_requests: number;
    avg_response_time_ms: number;
    total_bandwidth_bytes: number;
}

interface UsageResponse {
    data: UsageEntry[];
}

export const apiHubApi = {
    async listKeys() {
        const response = await apiClient.get<ApiKeysResponse>('/api-hub/keys');
        return response.data;
    },

    async createKey(data: {
        name: string;
        rateLimitPerMinute: number;
        rateLimitPerDay: number;
        isTest?: boolean;
    }) {
        const response = await apiClient.post<CreateApiKeyResponse>('/api-hub/keys', data);
        return response.data;
    },

    async revokeKey(keyId: string) {
        await apiClient.delete(`/api-hub/keys/${keyId}`);
    },

    async getUsage(keyId: string, days = 7) {
        const response = await apiClient.get<UsageResponse>(`/api-hub/keys/${keyId}/usage?days=${days}`);
        return response.data;
    },
};
