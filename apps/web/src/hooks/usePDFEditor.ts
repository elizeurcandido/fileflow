'use client';

import { useState } from 'react';
import { studioApi } from '@/lib/api/studio';

export interface Page {
    id: string;
    pageNumber: number;
    thumbnail: string;
    rotation: 0 | 90 | 180 | 270;
    cropArea?: { x: number; y: number; width: number; height: number };
    isDeleted: boolean;
}

export interface PipelineAction {
    id: string;
    type: 'REORDER' | 'ROTATE' | 'DELETE' | 'CROP' | 'RESTORE';
    timestamp: Date;
    data: {
        pageId?: string;
        pageIds?: string[];
        rotation?: number;
        cropArea?: { x: number; y: number; width: number; height: number };
        fromIndex?: number;
        toIndex?: number;
    };
    description: string;
}

export function usePDFEditor() {
    const [pages, setPages] = useState<Page[]>([]);
    const [pipeline, setPipeline] = useState<PipelineAction[]>([]);
    const [currentIndex, setCurrentIndex] = useState(-1);
    const [isLoading, setIsLoading] = useState(false);

    const createPlaceholderThumbnail = (pageNumber: number) => {
        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 300;
        const context = canvas.getContext('2d');
        if (!context) return '';

        context.fillStyle = '#f3f4f6';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = '#d1d5db';
        context.fillRect(16, 16, canvas.width - 32, canvas.height - 32);
        context.fillStyle = '#374151';
        context.font = 'bold 24px sans-serif';
        context.textAlign = 'center';
        context.fillText(`Pagina ${pageNumber}`, canvas.width / 2, canvas.height / 2);

        return canvas.toDataURL('image/jpeg', 0.75);
    };

    const renderPageThumbnail = async (pdf: any, pageNumber: number) => {
        const page = await pdf.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = 220;
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext('2d');

        if (!context) {
            return createPlaceholderThumbnail(pageNumber);
        }

        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
            canvasContext: context,
            viewport,
        }).promise;

        return canvas.toDataURL('image/jpeg', 0.82);
    };

    // Carregar PDF
    const loadPDF = async (file: File) => {
        setIsLoading(true);
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
            const loadingTask = pdfjs.getDocument({
                data: arrayBuffer,
                disableAutoFetch: true,
                disableStream: true,
            });
            const doc = await loadingTask.promise;
            const totalPages = doc.numPages;

            const newPages: Page[] = await Promise.all(
                Array.from({ length: totalPages }, async (_, index) => {
                    const pageNumber = index + 1;
                    let thumbnail = createPlaceholderThumbnail(pageNumber);

                    try {
                        thumbnail = await renderPageThumbnail(doc, pageNumber);
                    } catch (thumbError) {
                        console.warn(`Falha ao renderizar thumbnail da pagina ${pageNumber}:`, thumbError);
                    }

                    return {
                        id: `page-${Date.now()}-${pageNumber}`,
                        pageNumber,
                        thumbnail,
                        rotation: 0,
                        isDeleted: false,
                    } satisfies Page;
                })
            );

            await doc.destroy();

            setPages(newPages);
            setPipeline([]);
            setCurrentIndex(-1);
        } catch (error) {
            console.error('Erro ao carregar PDF:', error);
            const message = error instanceof Error ? error.message : 'Falha desconhecida';
            alert(`Erro ao carregar PDF: ${message}`);
        } finally {
            setIsLoading(false);
        }
    };

    // Adicionar ação ao pipeline
    const addAction = (action: Omit<PipelineAction, 'id' | 'timestamp'>) => {
        const newAction: PipelineAction = {
            id: `action-${Date.now()}`,
            timestamp: new Date(),
            ...action,
        };

        setPipeline((prev) => [...prev.slice(0, currentIndex + 1), newAction]);
        setCurrentIndex((prev) => prev + 1);
    };

    // Reordenar páginas
    const reorderPages = (fromIndex: number, toIndex: number) => {
        const activePages = pages.filter((p) => !p.isDeleted);
        const newPages = [...pages];

        const fromPage = activePages[fromIndex];
        const toPage = activePages[toIndex];

        const fromRealIndex = pages.indexOf(fromPage);
        const toRealIndex = pages.indexOf(toPage);

        const [moved] = newPages.splice(fromRealIndex, 1);
        newPages.splice(toRealIndex, 0, moved);

        setPages(newPages);

        addAction({
            type: 'REORDER',
            data: { fromIndex, toIndex },
            description: `Moveu página ${fromIndex + 1} para posição ${toIndex + 1}`,
        });
    };

    // Girar página
    const rotatePage = (pageId: string, degrees: number) => {
        setPages((prev) =>
            prev.map((page) =>
                page.id === pageId
                    ? { ...page, rotation: ((page.rotation + degrees) % 360) as any }
                    : page
            )
        );

        addAction({
            type: 'ROTATE',
            data: { pageId, rotation: degrees },
            description: `Girou página ${degrees}°`,
        });
    };

    // Deletar página
    const deletePage = (pageId: string) => {
        setPages((prev) =>
            prev.map((page) => (page.id === pageId ? { ...page, isDeleted: true } : page))
        );

        addAction({
            type: 'DELETE',
            data: { pageId },
            description: 'Deletou página',
        });
    };

    // Crop página
    const cropPage = (pageId: string, cropArea: { x: number; y: number; width: number; height: number }) => {
        setPages((prev) =>
            prev.map((page) => (page.id === pageId ? { ...page, cropArea } : page))
        );

        addAction({
            type: 'CROP',
            data: { pageId, cropArea },
            description: 'Cortou página',
        });
    };

    // Undo
    const undo = () => {
        if (currentIndex < 0) return;
        setCurrentIndex((prev) => prev - 1);
        // Reprocessar estado
        reprocessActions(pipeline.slice(0, currentIndex));
    };

    // Redo
    const redo = () => {
        if (currentIndex >= pipeline.length - 1) return;
        setCurrentIndex((prev) => prev + 1);
        // Aplicar próxima ação
        const nextAction = pipeline[currentIndex + 1];
        applyAction(nextAction);
    };

    // Aplicar ação
    const applyAction = (action: PipelineAction) => {
        // Implementar lógica de aplicar ação
    };

    // Reprocessar ações
    const reprocessActions = (actions: PipelineAction[]) => {
        // Resetar e reaplicar todas as ações
    };

    // Aplicar pipeline no backend
    const applyPipeline = async (uploadedFileId: string) => {
        if (pipeline.length === 0) {
            alert('Nenhuma alteração para aplicar');
            return;
        }

        try {
            const result = await studioApi.process(uploadedFileId, pipeline);
            if (result.success) {
                alert('PDF processado com sucesso!');
                return result.file;
            } else {
                throw new Error('Erro ao processar');
            }
        } catch (error) {
            console.error('Erro:', error);
            alert('Erro ao processar PDF');
        }
    };

    return {
        pages,
        pipeline,
        currentIndex,
        isLoading,
        loadPDF,
        reorderPages,
        rotatePage,
        deletePage,
        cropPage,
        undo,
        redo,
        applyPipeline,
    };
}
