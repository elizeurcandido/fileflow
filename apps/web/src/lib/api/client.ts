const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

type Envelope<T> = {
    success: boolean;
    data?: T;
    message?: string;
};

class ApiClient {
    private baseURL: string;

    constructor() {
        this.baseURL = API_URL;
    }

    private getHeaders(): HeadersInit {
        const headers: HeadersInit = {};

        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        return headers;
    }

    private getToken(): string | null {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('accessToken') || localStorage.getItem('token');
        }
        return null;
    }

    async request<T>(
        endpoint: string,
        options: RequestInit = {}
    ): Promise<T> {
        const url = `${this.baseURL}${endpoint}`;
        const isAuthEndpoint = endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/register');
        const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
        const providedHeaders = options.headers as Record<string, string> | undefined;

        const config: RequestInit = {
            ...options,
            headers: {
                ...this.getHeaders(),
                ...options.headers,
            },
        };

        if (!isFormData && options.body && !providedHeaders?.['Content-Type']) {
            (config.headers as Record<string, string>)['Content-Type'] = 'application/json';
        }

        let response: Response;
        try {
            response = await fetch(url, config);
        } catch {
            // API may still be booting; retry once before failing the request.
            await new Promise((resolve) => setTimeout(resolve, 1200));
            try {
                response = await fetch(url, config);
            } catch {
                throw new Error('Nao foi possivel conectar com a API. Verifique se o backend esta ativo na porta 3001.');
            }
        }

        if (response.status === 401 && !isAuthEndpoint) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('accessToken');
                localStorage.removeItem('refreshToken');
                localStorage.removeItem('user');

                if (!window.location.pathname.startsWith('/login')) {
                    window.location.href = '/login';
                }
            }

            throw new Error('Token invalido ou expirado. Faca login novamente.');
        }

        const payload = await response.json().catch(() => undefined) as Envelope<T> | T | undefined;

        if (!response.ok) {
            const message = (payload as Envelope<T> | undefined)?.message || response.statusText || 'Request failed';
            throw new Error(message);
        }

        if (payload && typeof payload === 'object' && 'success' in payload) {
            const envelope = payload as Envelope<T>;
            if (envelope.success === false) {
                throw new Error(envelope.message || 'Request failed');
            }

            if ('data' in envelope && envelope.data !== undefined) {
                return envelope.data;
            }

            return payload as T;
        }

        return payload as T;
    }

    get<T>(endpoint: string, options?: RequestInit): Promise<T> {
        return this.request<T>(endpoint, { ...options, method: 'GET' });
    }

    post<T>(endpoint: string, data?: any, options?: RequestInit): Promise<T> {
        return this.request<T>(endpoint, {
            ...options,
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    put<T>(endpoint: string, data?: any, options?: RequestInit): Promise<T> {
        return this.request<T>(endpoint, {
            ...options,
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
        return this.request<T>(endpoint, { ...options, method: 'DELETE' });
    }
}

export const apiClient = new ApiClient();
