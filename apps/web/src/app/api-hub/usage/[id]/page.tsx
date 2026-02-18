'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiHubApi } from '@/lib/api/api-hub';

interface UsageStat {
    date: string;
    total_requests: number;
    successful_requests: number;
    failed_requests: number;
    rate_limited_requests: number;
    avg_response_time_ms: number;
    total_bandwidth_bytes: number;
}

function formatBytes(bytes: number) {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export default function ApiUsagePage() {
    const params = useParams<{ id: string }>();
    const keyId = params.id;

    const [days, setDays] = useState(7);
    const [stats, setStats] = useState<UsageStat[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadStats = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await apiHubApi.getUsage(keyId, days);
            setStats(data as UsageStat[]);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar uso');
        } finally {
            setLoading(false);
        }
    }, [days, keyId]);

    useEffect(() => {
        loadStats();
    }, [loadStats]);

    const summary = useMemo(() => {
        const total = stats.reduce((acc, item) => acc + item.total_requests, 0);
        const success = stats.reduce((acc, item) => acc + item.successful_requests, 0);
        const failed = stats.reduce((acc, item) => acc + item.failed_requests, 0);
        const bandwidth = stats.reduce((acc, item) => acc + item.total_bandwidth_bytes, 0);
        const avgResponseMs = stats.length
            ? Math.round(stats.reduce((acc, item) => acc + item.avg_response_time_ms, 0) / stats.length)
            : 0;

        return { total, success, failed, bandwidth, avgResponseMs };
    }, [stats]);

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-6xl space-y-6">
                <div>
                    <Link href="/api-hub" className="text-sm text-primary-600 hover:underline">
                        Voltar para API Hub
                    </Link>
                    <h1 className="mt-2 text-3xl font-bold text-gray-900">Uso da API Key</h1>
                </div>

                <div className="flex gap-2">
                    {[7, 14, 30].map((value) => (
                        <button
                            key={value}
                            onClick={() => setDays(value)}
                            className={`rounded px-3 py-1 text-sm ${days === value ? 'bg-primary-600 text-white' : 'bg-white text-gray-700 border'}`}
                        >
                            {value} dias
                        </button>
                    ))}
                </div>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <div className="grid gap-4 md:grid-cols-4">
                    <Metric label="Requisições" value={summary.total.toLocaleString('pt-BR')} />
                    <Metric label="Sucesso" value={`${summary.total ? Math.round((summary.success / summary.total) * 100) : 0}%`} />
                    <Metric label="Tempo médio" value={`${summary.avgResponseMs} ms`} />
                    <Metric label="Banda" value={formatBytes(summary.bandwidth)} />
                </div>

                <div className="overflow-hidden rounded-lg bg-white shadow-sm">
                    {loading ? (
                        <div className="p-8 text-center text-gray-600">Carregando estatísticas...</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Data</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Total</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Sucesso</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Falhas</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Rate limit</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Tempo</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Banda</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {stats.map((item) => (
                                        <tr key={item.date}>
                                            <td className="px-4 py-3 text-sm text-gray-700">{new Date(item.date).toLocaleDateString('pt-BR')}</td>
                                            <td className="px-4 py-3 text-sm text-gray-700">{item.total_requests}</td>
                                            <td className="px-4 py-3 text-sm text-green-700">{item.successful_requests}</td>
                                            <td className="px-4 py-3 text-sm text-red-700">{item.failed_requests}</td>
                                            <td className="px-4 py-3 text-sm text-yellow-700">{item.rate_limited_requests}</td>
                                            <td className="px-4 py-3 text-sm text-gray-700">{item.avg_response_time_ms} ms</td>
                                            <td className="px-4 py-3 text-sm text-gray-700">{formatBytes(item.total_bandwidth_bytes)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function Metric({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg bg-white p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
        </div>
    );
}
