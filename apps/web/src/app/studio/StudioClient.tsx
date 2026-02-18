'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePDFEditor } from '@/hooks/usePDFEditor';
import PDFUploader from '@/components/studio/PDFUploader';
import PageGrid from '@/components/studio/PageGrid';
import PipelineViewer from '@/components/studio/PipelineViewer';
import TemplateManager from '@/components/studio/TemplateManager';
import { filesApi } from '@/lib/api/files';
import { useAuth } from '@/lib/context/AuthContext';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function StudioClient() {
    const editor = usePDFEditor();
    const router = useRouter();
    const { isAuthenticated, loading } = useAuth();

    const [showTemplates, setShowTemplates] = useState(false);
    const [fileId, setFileId] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [statusMessage, setStatusMessage] = useState('');
    const mergeInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!loading && !isAuthenticated) {
            router.push('/login');
        }
    }, [isAuthenticated, loading, router]);

    const uploadOneFile = async (file: File) => {
        const uploaded = await filesApi.upload(file);
        setFileId(uploaded.id);
        await editor.loadPDF(file);
    };

    const uploadAndMerge = async (files: File[]) => {
        const uploadedIds: string[] = [];

        for (let i = 0; i < files.length; i++) {
            setStatusMessage(`Fazendo upload ${i + 1}/${files.length}...`);
            const uploaded = await filesApi.upload(files[i]);
            uploadedIds.push(uploaded.id);
        }

        setStatusMessage('Criando merge dos PDFs...');
        const job = await filesApi.createProcessingJob('PDF_MERGE', uploadedIds);

        const startedAt = Date.now();
        const timeoutMs = 3 * 60 * 1000;

        while (true) {
            const current = await filesApi.getJobStatus(job.id);
            setStatusMessage(`Processando merge... ${current.progress || 0}%`);

            if (current.status === 'COMPLETED' && current.outputFileId) {
                setFileId(current.outputFileId);
                const downloadUrl = await filesApi.getDownloadLink(current.outputFileId);
                const response = await fetch(downloadUrl);
                const blob = await response.blob();
                const mergedFile = new File([blob], 'merged.pdf', { type: 'application/pdf' });
                await editor.loadPDF(mergedFile);
                return;
            }

            if (current.status === 'FAILED' || current.status === 'CANCELED') {
                throw new Error(current.error || 'Falha ao juntar PDFs');
            }

            if (Date.now() - startedAt > timeoutMs) {
                throw new Error('Tempo limite ao juntar PDFs');
            }

            await wait(1500);
        }
    };

    const handleFileUpload = async (files: File[]) => {
        if (!files.length) return;

        setIsUploading(true);
        setStatusMessage('');
        try {
            if (files.length === 1) {
                setStatusMessage('Fazendo upload...');
                await uploadOneFile(files[0]);
                return;
            }

            await uploadAndMerge(files);
        } catch (error) {
            console.error('Erro no upload:', error);
            const message = error instanceof Error ? error.message : 'Erro inesperado';
            alert(`Falha no upload do arquivo: ${message}`);
        } finally {
            setIsUploading(false);
            setStatusMessage('');
        }
    };

    const handleApplyPipeline = async () => {
        if (!fileId) {
            alert('Faca upload do arquivo primeiro.');
            return;
        }

        const result = await editor.applyPipeline(fileId);
        if (!result?.id) return;

        try {
            const downloadUrl = await filesApi.getDownloadLink(result.id);
            window.open(downloadUrl, '_blank', 'noopener,noreferrer');
        } catch (error) {
            console.error('Erro no download:', error);
        }
    };

    const handleCrop = (pageId: string) => {
        const area = { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
        editor.cropPage(pageId, area);
    };

    if (loading) {
        return <div className="p-6 text-gray-600">Carregando...</div>;
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
            <header className="border-b bg-white shadow-sm">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                    <div>
                        <h1 className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-3xl font-bold text-transparent">
                            FileFlow Studio
                        </h1>
                        <p className="mt-1 text-sm text-gray-600">Editor visual de PDF</p>
                        {statusMessage && <p className="mt-1 text-xs text-blue-700">{statusMessage}</p>}
                    </div>

                    {editor.pages.length > 0 && (
                        <div className="flex gap-3">
                            <input
                                ref={mergeInputRef}
                                type="file"
                                accept="application/pdf"
                                multiple
                                className="hidden"
                                onChange={(e) => handleFileUpload(Array.from(e.target.files || []))}
                            />
                            <button
                                onClick={() => mergeInputRef.current?.click()}
                                className="rounded-lg bg-blue-50 px-4 py-2 text-sm text-blue-700 hover:bg-blue-100"
                            >
                                Adicionar PDFs para juntar
                            </button>
                            <button
                                onClick={editor.undo}
                                disabled={editor.currentIndex < 0}
                                className="rounded-lg bg-gray-100 px-4 py-2 text-sm hover:bg-gray-200 disabled:opacity-50"
                            >
                                Desfazer
                            </button>
                            <button
                                onClick={editor.redo}
                                disabled={editor.currentIndex >= editor.pipeline.length - 1}
                                className="rounded-lg bg-gray-100 px-4 py-2 text-sm hover:bg-gray-200 disabled:opacity-50"
                            >
                                Refazer
                            </button>
                            <button
                                onClick={() => setShowTemplates(true)}
                                className="rounded-lg bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-700"
                            >
                                Templates
                            </button>
                            <button
                                onClick={handleApplyPipeline}
                                disabled={editor.pipeline.length === 0}
                                className="rounded-lg bg-green-600 px-6 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                            >
                                Aplicar alteracoes
                            </button>
                        </div>
                    )}
                </div>
            </header>

            <div className="flex h-[calc(100vh-88px)]">
                <main className="flex-1 overflow-auto">
                    {editor.isLoading || isUploading ? (
                        <div className="flex min-h-full items-center justify-center text-gray-600">
                            {statusMessage || 'Processando PDF...'}
                        </div>
                    ) : editor.pages.length === 0 ? (
                        <PDFUploader onFileSelect={handleFileUpload} isLoading={editor.isLoading || isUploading} multiple />
                    ) : (
                        <PageGrid
                            pages={editor.pages}
                            onReorder={editor.reorderPages}
                            onRotate={editor.rotatePage}
                            onDelete={editor.deletePage}
                            onCrop={handleCrop}
                        />
                    )}
                </main>

                {editor.pages.length > 0 && (
                    <PipelineViewer actions={editor.pipeline} currentIndex={editor.currentIndex} />
                )}
            </div>

            {showTemplates && (
                <TemplateManager
                    isOpen={showTemplates}
                    onClose={() => setShowTemplates(false)}
                    pipeline={editor.pipeline}
                />
            )}
        </div>
    );
}
