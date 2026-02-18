'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { Page } from '@/hooks/usePDFEditor';

interface PageThumbnailProps {
    page: Page;
    index: number;
    onRotate: (degrees: number) => void;
    onDelete: () => void;
    onCrop: () => void;
    dragHandleProps?: Record<string, any>;
}

export default function PageThumbnail({
    page,
    index,
    onRotate,
    onDelete,
    onCrop,
    dragHandleProps,
}: PageThumbnailProps) {
    const [showActions, setShowActions] = useState(false);

    return (
        <div
            className="group relative rounded-lg bg-white p-3 shadow-md transition-shadow hover:shadow-lg"
            onMouseEnter={() => setShowActions(true)}
            onMouseLeave={() => setShowActions(false)}
        >
            <div className="absolute left-2 top-2 z-10 rounded bg-blue-600 px-2 py-1 text-xs font-bold text-white">
                {index + 1}
            </div>

            <button
                type="button"
                className="absolute left-14 top-2 z-10 rounded bg-white/90 px-2 py-1 text-xs font-medium text-gray-700 shadow hover:bg-white"
                title="Arrastar para reordenar"
                {...dragHandleProps}
            >
                Arrastar
            </button>

            {page.rotation !== 0 && (
                <div className="absolute right-2 top-2 z-10 rounded bg-purple-500 px-2 py-1 text-xs text-white">
                    {page.rotation}°
                </div>
            )}

            {page.cropArea && (
                <div className="absolute right-2 top-10 z-10 rounded bg-green-500 px-2 py-1 text-xs text-white">
                    Cortado
                </div>
            )}

            <div className="relative mb-3 overflow-hidden rounded bg-gray-100">
                <Image
                    src={page.thumbnail}
                    alt={`Pagina ${index + 1}`}
                    width={400}
                    height={560}
                    unoptimized
                    className="h-auto w-full"
                    style={{ transform: `rotate(${page.rotation}deg)` }}
                />
            </div>

            {showActions && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-lg bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                        type="button"
                        onClick={() => onRotate(-90)}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="rounded-full bg-white p-2 transition-colors hover:bg-gray-100"
                        title="Girar -90"
                    >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M8 5a1 1 0 100 2h5.586l-1.293 1.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L13.586 5H8zM12 15a1 1 0 100-2H6.414l1.293-1.293a1 1 0 10-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L6.414 15H12z" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={() => onRotate(90)}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="rounded-full bg-white p-2 transition-colors hover:bg-gray-100"
                        title="Girar 90"
                    >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M4 3a2 2 0 100 4h12a2 2 0 100-4H4z" />
                            <path
                                fillRule="evenodd"
                                d="M3 8h14v7a2 2 0 01-2 2H5a2 2 0 01-2-2V8zm5 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z"
                                clipRule="evenodd"
                            />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={onCrop}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="rounded-full bg-white p-2 transition-colors hover:bg-gray-100"
                        title="Cortar"
                    >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M8 1a1 1 0 011 1v7.535l4.243-4.242a1 1 0 111.414 1.414L10.414 11l4.243 4.243a1 1 0 11-1.414 1.414L9 12.414V20a1 1 0 11-2 0v-7.535L2.757 16.707a1 1 0 11-1.414-1.414L5.586 11 1.343 6.757a1 1 0 111.414-1.414L7 9.586V2a1 1 0 011-1z" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={onDelete}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="rounded-full bg-red-500 p-2 text-white transition-colors hover:bg-red-600"
                        title="Excluir"
                    >
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                            <path
                                fillRule="evenodd"
                                d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                clipRule="evenodd"
                            />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
}
