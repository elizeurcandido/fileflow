'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiHubApi, ApiKey } from '@/lib/api/api-hub';

export default function ApiKeysPage() {
    const [keys, setKeys] = useState<ApiKey[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [creating, setCreating] = useState(false);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [createdKey, setCreatedKey] = useState<string | null>(null);

    const [newKeyData, setNewKeyData] = useState({
        name: '',
        rateLimitPerMinute: 60,
        rateLimitPerDay: 1000,
        isTest: false,
    });

    const loadKeys = useCallback(async () => {
        try {
            setIsLoading(true);
            setError(null);
            const data = await apiHubApi.listKeys();
            setKeys(data);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar API Keys');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadKeys();
    }, [loadKeys]);

    async function createKey() {
        if (!newKeyData.name.trim()) {
            setError('O nome da chave é obrigatório.');
            return;
        }

        try {
            setCreating(true);
            setError(null);
            const data = await apiHubApi.createKey(newKeyData);
            setCreatedKey(data.temporaryFullKey);
            setNewKeyData({ name: '', rateLimitPerMinute: 60, rateLimitPerDay: 1000, isTest: false });
            await loadKeys();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao criar API key');
        } finally {
            setCreating(false);
        }
    }

    async function revokeKey(keyId: string) {
        if (!confirm('Deseja revogar esta chave?')) return;

        try {
            setRevokingId(keyId);
            setError(null);
            await apiHubApi.revokeKey(keyId);
            await loadKeys();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao revogar API key');
        } finally {
            setRevokingId(null);
        }
    }

    async function copyToClipboard(value: string) {
        await navigator.clipboard.writeText(value);
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-6xl space-y-6">
                <header className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">API Hub</h1>
                        <p className="text-sm text-gray-600">Gerencie chaves e acompanhe o uso da integração.</p>
                    </div>
                    <button
                        onClick={() => setShowCreateModal(true)}
                        className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
                    >
                        Nova chave
                    </button>
                </header>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <section className="overflow-hidden rounded-lg bg-white shadow-sm">
                    {isLoading ? (
                        <div className="p-8 text-center text-gray-600">Carregando chaves...</div>
                    ) : keys.length === 0 ? (
                        <div className="p-8 text-center text-gray-600">Nenhuma chave encontrada.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Nome</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Preview</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Limites</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Uso</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-gray-500">Ações</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {keys.map((key) => (
                                        <tr key={key.id}>
                                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{key.name}</td>
                                            <td className="px-4 py-3 text-sm text-gray-700">
                                                <button onClick={() => copyToClipboard(key.keyPreview)} className="rounded bg-gray-100 px-2 py-1 font-mono">
                                                    {key.keyPreview}
                                                </button>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">
                                                {key.rateLimitPerMinute}/min • {key.rateLimitPerDay}/dia
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">
                                                <Link href={`/api-hub/usage/${key.id}`} className="text-primary-600 hover:underline">
                                                    Ver estatísticas
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {key.isActive ? (
                                                    <button
                                                        onClick={() => revokeKey(key.id)}
                                                        disabled={revokingId === key.id}
                                                        className="text-sm text-red-600 hover:underline disabled:opacity-50"
                                                    >
                                                        {revokingId === key.id ? 'Revogando...' : 'Revogar'}
                                                    </button>
                                                ) : (
                                                    <span className="rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-500">Revogada</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>

            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
                        <h2 className="mb-4 text-xl font-bold text-gray-900">Criar API key</h2>
                        {createdKey ? (
                            <div className="space-y-4">
                                <p className="text-sm text-gray-700">Copie a chave agora, ela não será exibida novamente.</p>
                                <code className="block rounded border bg-gray-50 p-3 text-xs break-all">{createdKey}</code>
                                <button onClick={() => copyToClipboard(createdKey)} className="rounded bg-primary-600 px-4 py-2 text-sm text-white">
                                    Copiar chave
                                </button>
                            </div>
                        ) : (
                            <form
                                className="space-y-4"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    createKey();
                                }}
                            >
                                <input
                                    value={newKeyData.name}
                                    onChange={(event) => setNewKeyData((prev) => ({ ...prev, name: event.target.value }))}
                                    className="w-full rounded-lg border px-3 py-2 text-sm"
                                    placeholder="Nome da chave"
                                />
                                <div className="grid grid-cols-2 gap-3">
                                    <input
                                        type="number"
                                        min={1}
                                        value={newKeyData.rateLimitPerMinute}
                                        onChange={(event) =>
                                            setNewKeyData((prev) => ({ ...prev, rateLimitPerMinute: Number(event.target.value) || 1 }))
                                        }
                                        className="rounded-lg border px-3 py-2 text-sm"
                                    />
                                    <input
                                        type="number"
                                        min={1}
                                        value={newKeyData.rateLimitPerDay}
                                        onChange={(event) =>
                                            setNewKeyData((prev) => ({ ...prev, rateLimitPerDay: Number(event.target.value) || 1 }))
                                        }
                                        className="rounded-lg border px-3 py-2 text-sm"
                                    />
                                </div>
                                <label className="flex items-center gap-2 text-sm text-gray-700">
                                    <input
                                        type="checkbox"
                                        checked={newKeyData.isTest}
                                        onChange={(event) => setNewKeyData((prev) => ({ ...prev, isTest: event.target.checked }))}
                                    />
                                    Ambiente de teste
                                </label>
                                <div className="flex justify-end gap-2">
                                    <button type="button" onClick={() => setShowCreateModal(false)} className="rounded border px-3 py-2 text-sm">
                                        Fechar
                                    </button>
                                    <button type="submit" disabled={creating} className="rounded bg-primary-600 px-3 py-2 text-sm text-white disabled:opacity-50">
                                        {creating ? 'Criando...' : 'Criar'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
