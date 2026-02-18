'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, FileText, RefreshCw } from 'lucide-react';
import { filesApi, FileListItem, FilesPagination } from '@/lib/api/files';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

export default function DashboardFilesPage() {
    const [files, setFiles] = useState<FileListItem[]>([]);
    const [pagination, setPagination] = useState<FilesPagination | null>(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    useEffect(() => {
        loadFiles(page);
    }, [page]);

    async function loadFiles(currentPage: number) {
        try {
            setLoading(true);
            setError(null);

            const result = await filesApi.list(currentPage, 20);
            setFiles(result.files);
            setPagination(result.pagination);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar arquivos');
        } finally {
            setLoading(false);
        }
    }

    async function handleDownload(file: FileListItem) {
        try {
            setDownloadingId(file.id);
            const url = await filesApi.getDownloadLink(file.id);
            window.open(url, '_blank', 'noopener,noreferrer');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao gerar link de download');
        } finally {
            setDownloadingId(null);
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                    <h1 className="text-3xl font-bold text-gray-900">Files</h1>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 text-sm text-primary-600 hover:underline"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back to Dashboard
                    </Link>
                </div>

                {error && (
                    <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <div className="bg-white rounded-lg shadow overflow-hidden">
                    <div className="flex items-center justify-between border-b px-6 py-4">
                        <h2 className="text-lg font-semibold text-gray-900">Your files</h2>
                        <button
                            onClick={() => loadFiles(page)}
                            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Refresh
                        </button>
                    </div>

                    {loading ? (
                        <div className="p-8 text-center text-gray-500">Loading files...</div>
                    ) : files.length === 0 ? (
                        <div className="p-8 text-center">
                            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                            <p className="text-gray-700 font-medium">No files yet</p>
                            <p className="text-gray-500 mt-1">
                                Uploaded and processed files will appear here.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Name</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Type</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Size</th>
                                            <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Uploaded</th>
                                            <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 bg-white">
                                        {files.map((file) => (
                                            <tr key={file.id}>
                                                <td className="px-6 py-4 text-sm font-medium text-gray-900">{file.originalName}</td>
                                                <td className="px-6 py-4 text-sm text-gray-600">{file.mimeType}</td>
                                                <td className="px-6 py-4 text-sm text-gray-600">{formatBytes(file.size)}</td>
                                                <td className="px-6 py-4 text-sm text-gray-600">
                                                    {dateFormatter.format(new Date(file.uploadedAt))}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        onClick={() => handleDownload(file)}
                                                        disabled={downloadingId === file.id}
                                                        className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline disabled:opacity-50"
                                                    >
                                                        <Download className="w-4 h-4" />
                                                        {downloadingId === file.id ? 'Loading...' : 'Download'}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {pagination && (
                                <div className="flex items-center justify-between border-t px-6 py-4 text-sm text-gray-600">
                                    <span>
                                        Page {pagination.page} of {pagination.totalPages} • {pagination.total} files
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                            disabled={pagination.page <= 1}
                                            className="rounded border px-3 py-1 disabled:opacity-50"
                                        >
                                            Previous
                                        </button>
                                        <button
                                            onClick={() => setPage((p) => p + 1)}
                                            disabled={pagination.page >= pagination.totalPages}
                                            className="rounded border px-3 py-1 disabled:opacity-50"
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
