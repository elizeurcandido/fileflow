'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/context/AuthContext';
import { usersApi } from '@/lib/api/users';

export default function SettingsPage() {
    const { logout } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [formData, setFormData] = useState({ name: '', email: '' });
    const [createdAt, setCreatedAt] = useState<string>('');

    useEffect(() => {
        void loadProfile();
    }, []);

    async function loadProfile() {
        try {
            setLoading(true);
            setError(null);
            const user = await usersApi.getMe();
            setFormData({ name: user.name, email: user.email });
            setCreatedAt(user.createdAt);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar perfil');
        } finally {
            setLoading(false);
        }
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        try {
            setSaving(true);
            setError(null);
            setSuccess(null);
            await usersApi.updateProfile(formData);
            setSuccess('Perfil atualizado com sucesso.');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil');
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return <div className="min-h-screen bg-gray-50 p-8 text-center text-gray-600">Carregando perfil...</div>;
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-3xl space-y-6">
                <header className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
                        <p className="text-sm text-gray-600">Atualize dados da sua conta e atalhos de integração.</p>
                    </div>
                    <Link href="/dashboard" className="text-sm text-primary-600 hover:underline">
                        Voltar
                    </Link>
                </header>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}
                {success && (
                    <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                        {success}
                    </div>
                )}

                <section className="rounded-lg bg-white p-6 shadow-sm">
                    <h2 className="mb-4 text-lg font-semibold text-gray-900">Perfil</h2>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Nome</label>
                            <input
                                value={formData.name}
                                onChange={(event) => setFormData((prev) => ({ ...prev, name: event.target.value }))}
                                className="w-full rounded-lg border px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
                            <input
                                type="email"
                                value={formData.email}
                                onChange={(event) => setFormData((prev) => ({ ...prev, email: event.target.value }))}
                                className="w-full rounded-lg border px-3 py-2 text-sm"
                            />
                        </div>
                        <p className="text-xs text-gray-500">
                            Conta criada em {createdAt ? new Date(createdAt).toLocaleDateString('pt-BR') : '-'}
                        </p>
                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-primary-600 px-4 py-2 text-sm text-white hover:bg-primary-700 disabled:opacity-50"
                        >
                            {saving ? 'Salvando...' : 'Salvar alterações'}
                        </button>
                    </form>
                </section>

                <section className="rounded-lg bg-white p-6 shadow-sm">
                    <h2 className="mb-3 text-lg font-semibold text-gray-900">Atalhos</h2>
                    <div className="flex flex-wrap gap-3">
                        <Link href="/api-hub" className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
                            Gerenciar API Keys
                        </Link>
                        <Link href="/dashboard/team" className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
                            Gerenciar time
                        </Link>
                        <button onClick={logout} className="rounded border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50">
                            Sair da conta
                        </button>
                    </div>
                </section>
            </div>
        </div>
    );
}
