'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FileText } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';

const registerSchema = z.object({
    name: z.string().min(2, 'Nome deve ter no mínimo 2 caracteres'),
    email: z.string().email('Email inválido'),
    tenantName: z.string().min(2, 'Nome da empresa deve ter no mínimo 2 caracteres'),
    password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
    confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
});

type RegisterFormData = z.infer<typeof registerSchema>;

export default function RegisterPage() {
    const { register: registerUser } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterFormData>({
        resolver: zodResolver(registerSchema),
    });

    const onSubmit = async (data: RegisterFormData) => {
        try {
            setLoading(true);
            setError(null);

            await registerUser({
                name: data.name,
                email: data.email,
                tenantName: data.tenantName,
                password: data.password,
            });
        } catch (err: any) {
            setError(err.message || 'Erro ao criar conta. Tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
            {/* Background decoration */}
            <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-10"></div>

            {/* Glow effects */}
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>

            {/* Register Card */}
            <div className="relative w-full max-w-md">
                <div className="bg-white/10 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 p-8">
                    {/* Logo */}
                    <div className="flex justify-center mb-8">
                        <div className="flex items-center gap-2">
                            <div className="p-3 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600">
                                <FileText className="w-8 h-8 text-white" />
                            </div>
                            <span className="text-2xl font-bold text-white">FileFlow</span>
                        </div>
                    </div>

                    {/* Header */}
                    <div className="text-center mb-8">
                        <h1 className="text-3xl font-bold text-white mb-2">Criar conta</h1>
                        <p className="text-gray-300">Comece grátis, sem cartão de crédito</p>
                    </div>

                    {/* Error Alert */}
                    {error && (
                        <div className="mb-6">
                            <Alert type="error" message={error} onClose={() => setError(null)} />
                        </div>
                    )}

                    {/* Register Form */}
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                        <div>
                            <Input
                                {...register('name')}
                                type="text"
                                label="Nome completo"
                                placeholder="João Silva"
                                error={errors.name?.message}
                                disabled={loading}
                                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
                            />
                        </div>

                        <div>
                            <Input
                                {...register('email')}
                                type="email"
                                label="Email"
                                placeholder="seu@email.com"
                                error={errors.email?.message}
                                disabled={loading}
                                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
                            />
                        </div>

                        <div>
                            <Input
                                {...register('tenantName')}
                                type="text"
                                label="Nome da empresa"
                                placeholder="MinhaEmpresa"
                                error={errors.tenantName?.message}
                                disabled={loading}
                                helperText="Será usado para criar seu workspace"
                                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
                            />
                        </div>

                        <div>
                            <Input
                                {...register('password')}
                                type="password"
                                label="Senha"
                                placeholder="••••••••"
                                error={errors.password?.message}
                                disabled={loading}
                                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
                            />
                        </div>

                        <div>
                            <Input
                                {...register('confirmPassword')}
                                type="password"
                                label="Confirmar senha"
                                placeholder="••••••••"
                                error={errors.confirmPassword?.message}
                                disabled={loading}
                                className="bg-white/10 border-white/20 text-white placeholder:text-gray-400"
                            />
                        </div>

                        {/* Terms */}
                        <p className="text-xs text-gray-400">
                            Ao criar uma conta, você concorda com nossos{' '}
                            <Link href="/terms" className="text-blue-400 hover:text-blue-300">
                                Termos de Serviço
                            </Link>{' '}
                            e{' '}
                            <Link href="/privacy" className="text-blue-400 hover:text-blue-300">
                                Política de Privacidade
                            </Link>
                        </p>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            variant="primary"
                            size="lg"
                            fullWidth
                            loading={loading}
                        >
                            Criar conta
                        </Button>
                    </form>

                    {/* Divider */}
                    <div className="relative my-8">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-white/20"></div>
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-4 bg-transparent text-gray-400">ou</span>
                        </div>
                    </div>

                    {/* Login Link */}
                    <div className="text-center">
                        <p className="text-gray-300">
                            Já tem uma conta?{' '}
                            <Link
                                href="/login"
                                className="font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                            >
                                Entrar
                            </Link>
                        </p>
                    </div>
                </div>

                {/* Back to Home */}
                <div className="mt-6 text-center">
                    <Link
                        href="/"
                        className="text-sm text-gray-400 hover:text-white transition-colors"
                    >
                        ← Voltar para a página inicial
                    </Link>
                </div>
            </div>
        </div>
    );
}
