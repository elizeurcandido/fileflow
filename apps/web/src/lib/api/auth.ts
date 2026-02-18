import { apiClient } from './client';

export interface RegisterData {
    email: string;
    password: string;
    name: string;
    tenantName: string;
}

export interface LoginData {
    email: string;
    password: string;
}

export interface AuthResponse {
    accessToken: string;
    refreshToken: string;
    user: {
        id: string;
        email: string;
        name: string;
        role: string;
        tenantId: string;
    };
    tenant: {
        id: string;
        name: string;
        slug: string;
    };
}

export const authApi = {
    register: (data: RegisterData) =>
        apiClient.post<AuthResponse>('/auth/register', data),

    login: (data: LoginData) =>
        apiClient.post<AuthResponse>('/auth/login', data),

    logout: () => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('user');
        }
    },

    getStoredAuth: () => {
        if (typeof window !== 'undefined') {
            const accessToken = localStorage.getItem('accessToken');
            const user = localStorage.getItem('user');

            if (accessToken && user) {
                try {
                    return {
                        accessToken,
                        user: JSON.parse(user),
                    };
                } catch {
                    // Cleanup invalid persisted auth state (e.g. "undefined")
                    localStorage.removeItem('accessToken');
                    localStorage.removeItem('refreshToken');
                    localStorage.removeItem('user');
                }
            }
        }
        return null;
    },

    setTokens: (tokens: { accessToken: string; refreshToken: string }) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('accessToken', tokens.accessToken);
            localStorage.setItem('refreshToken', tokens.refreshToken);
        }
    },

    setUser: (user: AuthResponse['user']) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('user', JSON.stringify(user));
        }
    },
};
