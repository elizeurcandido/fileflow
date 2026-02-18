'use client';

import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PageThumbnail from './PageThumbnail';
import type { Page } from '@/hooks/usePDFEditor';

interface PageGridProps {
    pages: Page[];
    onReorder: (fromIndex: number, toIndex: number) => void;
    onRotate: (pageId: string, degrees: number) => void;
    onDelete: (pageId: string) => void;
    onCrop: (pageId: string) => void;
}

function SortablePage({
    page,
    index,
    onRotate,
    onDelete,
    onCrop,
}: {
    page: Page;
    index: number;
    onRotate: (degrees: number) => void;
    onDelete: () => void;
    onCrop: () => void;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: page.id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        cursor: 'grab',
    };

    return (
        <div ref={setNodeRef} style={style}>
            <PageThumbnail
                page={page}
                index={index}
                onRotate={onRotate}
                onDelete={onDelete}
                onCrop={onCrop}
                dragHandleProps={{ ...attributes, ...listeners }}
            />
        </div>
    );
}

export default function PageGrid({
    pages,
    onReorder,
    onRotate,
    onDelete,
    onCrop,
}: PageGridProps) {
    const activePages = pages.filter((p) => !p.isDeleted);

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            const oldIndex = activePages.findIndex((p) => p.id === active.id);
            const newIndex = activePages.findIndex((p) => p.id === over.id);
            onReorder(oldIndex, newIndex);
        }
    };

    if (activePages.length === 0) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center text-gray-500">
                    <p className="text-xl">Todas as páginas foram removidas</p>
                    <p className="text-sm mt-2">Desfaça as ações para restaurar</p>
                </div>
            </div>
        );
    }

    return (
        <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={activePages.map((p) => p.id)} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 p-6">
                    {activePages.map((page, idx) => (
                        <SortablePage
                            key={page.id}
                            page={page}
                            index={idx}
                            onRotate={(degrees) => onRotate(page.id, degrees)}
                            onDelete={() => onDelete(page.id)}
                            onCrop={() => onCrop(page.id)}
                        />
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    );
}
