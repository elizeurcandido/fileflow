import { apiClient } from './client';

export interface CurrentUserProfile {
    id: string;
    name: string;
    email: string;
    role: string;
    teamId?: string;
    createdAt: string;
    updatedAt: string;
}

interface CurrentUserResponse {
    success: boolean;
    data: CurrentUserProfile;
}

interface UpdateProfileResponse {
    success: boolean;
    data: CurrentUserProfile;
}

export const usersApi = {
    async getMe() {
        const response = await apiClient.get<CurrentUserResponse>('/users/me');
        return response.data;
    },

    async updateProfile(data: { name: string; email: string }) {
        const response = await apiClient.put<UpdateProfileResponse>('/users/profile', data);
        return response.data;
    },
};
