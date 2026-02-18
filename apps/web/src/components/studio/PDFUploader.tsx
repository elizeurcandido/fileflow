'use client';

import { useRef } from 'react';

interface PDFUploaderProps {
    onFileSelect: (files: File[]) => void;
    isLoading?: boolean;
    multiple?: boolean;
}

export default function PDFUploader({ onFileSelect, isLoading, multiple = true }: PDFUploaderProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || []);
        const pdfFiles = selectedFiles.filter((file) => file.type === 'application/pdf');

        if (pdfFiles.length === 0) {
            alert('Por favor, selecione um arquivo PDF');
            return;
        }

        onFileSelect(pdfFiles);
        e.target.value = '';
    };

    return (
        <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
                <div className="mb-8">
                    <div className="w-24 h-24 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center">
                        <svg
                            className="w-12 h-12 text-blue-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                            />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">
                        Upload seu PDF
                    </h2>
                    <p className="text-gray-600 mb-6">
                        Edite, reorganize e transforme suas páginas PDF
                    </p>
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    multiple={multiple}
                    onChange={handleFileChange}
                    className="hidden"
                    aria-label="Selecionar arquivo PDF"
                />

                <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                    className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                    {isLoading ? 'Carregando...' : multiple ? 'Selecionar PDF(s)' : 'Selecionar PDF'}
                </button>

                <p className="mt-4 text-sm text-gray-500">
                    {multiple
                        ? 'Selecione um ou mais PDFs para editar ou juntar'
                        : 'Selecione um arquivo PDF'}
                </p>
            </div>
        </div>
    );
}
