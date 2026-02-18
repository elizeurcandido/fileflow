'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authApi, AuthResponse, LoginData, RegisterData } from '@/lib/api/auth';

interface AuthContextType {
    user: AuthResponse['user'] | null;
    loading: boolean;
    login: (data: LoginData) => Promise<void>;
    register: (data: RegisterData) => Promise<void>;
    logout: () => void;
    isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthResponse['user'] | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        // Check for stored auth on mount
        const stored = authApi.getStoredAuth();
        if (stored) {
            setUser(stored.user);
        }
        setLoading(false);
    }, []);

    const login = async (data: LoginData) => {
        const response = await authApi.login(data);

        authApi.setTokens({
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
        });
        authApi.setUser(response.user);

        setUser(response.user);
        router.push('/dashboard');
    };

    const register = async (data: RegisterData) => {
        const response = await authApi.register(data);

        authApi.setTokens({
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
        });
        authApi.setUser(response.user);

        setUser(response.user);
        router.push('/dashboard');
    };

    const logout = () => {
        authApi.logout();
        setUser(null);
        router.push('/login');
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                register,
                logout,
                isAuthenticated: !!user,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
