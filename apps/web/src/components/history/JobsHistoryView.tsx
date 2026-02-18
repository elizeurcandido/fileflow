'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, Clock, Download, RefreshCw, RotateCcw, AlertCircle } from 'lucide-react';
import { historyApi, HistoryJob, HistoryJobStatus, HistoryJobTool } from '@/lib/api/history';

const toolLabels: Record<HistoryJobTool, string> = {
    COMPRESS: 'Compressão',
    MERGE: 'Mesclagem',
    SPLIT: 'Divisão',
    CONVERT: 'Conversão',
    OCR: 'OCR',
    STUDIO_PROCESS: 'Studio',
};

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
});

interface JobsHistoryViewProps {
    title: string;
    backHref: string;
    backLabel: string;
}

export default function JobsHistoryView({ title, backHref, backLabel }: JobsHistoryViewProps) {
    const [jobs, setJobs] = useState<HistoryJob[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState<'ALL' | HistoryJobStatus>('ALL');
    const [tool, setTool] = useState<'ALL' | HistoryJobTool>('ALL');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [reprocessingId, setReprocessingId] = useState<string | null>(null);

    const loadHistory = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const result = await historyApi.list({
                page,
                limit: 15,
                status: status === 'ALL' ? undefined : status,
                tool: tool === 'ALL' ? undefined : tool,
            });

            setJobs(result.jobs);
            setTotalPages(result.totalPages || 1);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar histórico');
        } finally {
            setLoading(false);
        }
    }, [page, status, tool]);

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    useEffect(() => {
        const interval = setInterval(loadHistory, 10000);
        return () => clearInterval(interval);
    }, [loadHistory]);

    const runningCount = useMemo(
        () => jobs.filter((job) => job.status === 'PENDING' || job.status === 'PROCESSING').length,
        [jobs],
    );

    async function handleDownload(jobId: string) {
        try {
            const data = await historyApi.getDownloadLink(jobId);
            window.open(data.downloadUrl, '_blank', 'noopener,noreferrer');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao gerar link de download');
        }
    }

    async function handleReprocess(jobId: string) {
        try {
            setReprocessingId(jobId);
            await historyApi.reprocess(jobId);
            await loadHistory();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao reprocessar arquivo');
        } finally {
            setReprocessingId(null);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-7xl space-y-6">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
                        <p className="mt-1 text-sm text-gray-600">
                            {runningCount > 0 ? `${runningCount} processamentos em andamento` : 'Nenhum processamento em andamento'}
                        </p>
                    </div>
                    <Link href={backHref} className="inline-flex items-center gap-2 text-sm text-primary-600 hover:underline">
                        <ArrowLeft className="h-4 w-4" />
                        {backLabel}
                    </Link>
                </div>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <div className="rounded-lg bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value as 'ALL' | HistoryJobStatus);
                                setPage(1);
                            }}
                            className="rounded-lg border px-3 py-2 text-sm"
                        >
                            <option value="ALL">Todos os status</option>
                            <option value="PENDING">Pendente</option>
                            <option value="PROCESSING">Processando</option>
                            <option value="COMPLETED">Concluído</option>
                            <option value="FAILED">Falhou</option>
                            <option value="CANCELED">Cancelado</option>
                        </select>

                        <select
                            value={tool}
                            onChange={(event) => {
                                setTool(event.target.value as 'ALL' | HistoryJobTool);
                                setPage(1);
                            }}
                            className="rounded-lg border px-3 py-2 text-sm"
                        >
                            <option value="ALL">Todas as ferramentas</option>
                            <option value="COMPRESS">Compressão</option>
                            <option value="MERGE">Mesclagem</option>
                            <option value="SPLIT">Divisão</option>
                            <option value="CONVERT">Conversão</option>
                            <option value="OCR">OCR</option>
                            <option value="STUDIO_PROCESS">Studio</option>
                        </select>

                        <button
                            onClick={loadHistory}
                            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        >
                            <RefreshCw className="h-4 w-4" />
                            Atualizar
                        </button>
                    </div>
                </div>

                <div className="overflow-hidden rounded-lg bg-white shadow-sm">
                    {loading ? (
                        <div className="p-8 text-center text-gray-600">Carregando histórico...</div>
                    ) : jobs.length === 0 ? (
                        <div className="p-10 text-center text-gray-600">
                            <Clock className="mx-auto mb-2 h-8 w-8 text-gray-400" />
                            Nenhum job encontrado para os filtros atuais.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Ferramenta</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Status</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Criado em</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-gray-500">Arquivo</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wide text-gray-500">Ações</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {jobs.map((job) => (
                                        <tr key={job.id}>
                                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{toolLabels[job.tool] || job.tool}</td>
                                            <td className="px-4 py-3 text-sm">
                                                <StatusPill status={job.status} />
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">{dateFormatter.format(new Date(job.createdAt))}</td>
                                            <td className="px-4 py-3 text-sm text-gray-600">
                                                {job.outputFileName || (job.status === 'FAILED' ? '-' : 'Processando...')}
                                            </td>
                                            <td className="px-4 py-3 text-right text-sm">
                                                <div className="flex items-center justify-end gap-3">
                                                    {job.status === 'COMPLETED' && job.isAvailable && (
                                                        <button
                                                            onClick={() => handleDownload(job.id)}
                                                            className="inline-flex items-center gap-1 text-primary-600 hover:underline"
                                                        >
                                                            <Download className="h-4 w-4" />
                                                            Download
                                                        </button>
                                                    )}
                                                    {(job.status === 'FAILED' || job.status === 'COMPLETED') && (
                                                        <button
                                                            onClick={() => handleReprocess(job.id)}
                                                            disabled={reprocessingId === job.id}
                                                            className="inline-flex items-center gap-1 text-gray-700 hover:underline disabled:opacity-50"
                                                        >
                                                            <RotateCcw className="h-4 w-4" />
                                                            {reprocessingId === job.id ? 'Reprocessando...' : 'Reprocessar'}
                                                        </button>
                                                    )}
                                                </div>
                                                {job.error && (
                                                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-red-600">
                                                        <AlertCircle className="h-3 w-3" />
                                                        {job.error}
                                                    </p>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2">
                    <button
                        onClick={() => setPage((value) => Math.max(1, value - 1))}
                        disabled={page <= 1}
                        className="rounded border px-3 py-1 text-sm disabled:opacity-50"
                    >
                        Anterior
                    </button>
                    <span className="text-sm text-gray-600">Página {page} de {Math.max(totalPages, 1)}</span>
                    <button
                        onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                        disabled={page >= totalPages}
                        className="rounded border px-3 py-1 text-sm disabled:opacity-50"
                    >
                        Próxima
                    </button>
                </div>
            </div>
        </div>
    );
}

function StatusPill({ status }: { status: HistoryJobStatus }) {
    if (status === 'COMPLETED') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                <CheckCircle className="h-3.5 w-3.5" />
                Concluído
            </span>
        );
    }

    if (status === 'PROCESSING') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Processando
            </span>
        );
    }

    if (status === 'FAILED') {
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5" />
                Falhou
            </span>
        );
    }

    return (
        <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-1 text-xs font-medium text-yellow-700">
            <Clock className="h-3.5 w-3.5" />
            {status === 'PENDING' ? 'Pendente' : 'Cancelado'}
        </span>
    );
}
