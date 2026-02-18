'use client';

import { useState, useEffect } from 'react';
import type { PipelineAction } from '@/hooks/usePDFEditor';
import { studioApi } from '@/lib/api/studio';

interface Template {
    id: string;
    name: string;
    description?: string;
    actionCount: number;
    isPublic: boolean;
    isMine: boolean;
    createdAt: string;
}

interface TemplateManagerProps {
    isOpen: boolean;
    onClose: () => void;
    pipeline: PipelineAction[];
    onApplyTemplate?: (templateId: string) => void;
}

export default function TemplateManager({
    isOpen,
    onClose,
    pipeline,
    onApplyTemplate,
}: TemplateManagerProps) {
    const [templates, setTemplates] = useState<Template[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [showSaveForm, setShowSaveForm] = useState(false);
    const [templateName, setTemplateName] = useState('');
    const [templateDescription, setTemplateDescription] = useState('');

    useEffect(() => {
        if (isOpen) {
            loadTemplates();
        }
    }, [isOpen]);

    const loadTemplates = async () => {
        setIsLoading(true);
        try {
            const data = await studioApi.listTemplates();
            setTemplates(data as Template[]);
        } catch (error) {
            console.error('Erro ao carregar templates:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const saveTemplate = async () => {
        if (!templateName.trim()) {
            alert('Digite um nome para o template');
            return;
        }

        try {
            await studioApi.createTemplate({
                name: templateName,
                description: templateDescription,
                actions: pipeline,
                isPublic: false,
            });
            alert('Template salvo com sucesso!');
            setTemplateName('');
            setTemplateDescription('');
            setShowSaveForm(false);
            loadTemplates();
        } catch (error) {
            console.error('Erro ao salvar template:', error);
            alert('Erro ao salvar template');
        }
    };

    const deleteTemplate = async (id: string) => {
        if (!confirm('Deseja mesmo deletar este template?')) return;

        try {
            await studioApi.deleteTemplate(id);
            loadTemplates();
        } catch (error) {
            console.error('Erro ao deletar:', error);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
                    <h2 className="text-2xl font-bold">Meus Templates</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700"
                        aria-label="Fechar"
                        title="Fechar"
                    >
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                            <path
                                fillRule="evenodd"
                                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                                clipRule="evenodd"
                            />
                        </svg>
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    {/* Save Form */}
                    {showSaveForm ? (
                        <div className="mb-6 p-4 bg-blue-50 rounded-lg">
                            <h3 className="font-bold mb-3">Salvar Pipeline como Template</h3>
                            <input
                                type="text"
                                placeholder="Nome do template"
                                value={templateName}
                                onChange={(e) => setTemplateName(e.target.value)}
                                className="w-full px-3 py-2 border rounded mb-2"
                            />
                            <textarea
                                placeholder="Descrição (opcional)"
                                value={templateDescription}
                                onChange={(e) => setTemplateDescription(e.target.value)}
                                className="w-full px-3 py-2 border rounded mb-3"
                                rows={2}
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={saveTemplate}
                                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                                >
                                    Salvar
                                </button>
                                <button
                                    onClick={() => setShowSaveForm(false)}
                                    className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => setShowSaveForm(true)}
                            disabled={pipeline.length === 0}
                            className="w-full mb-6 px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                        >
                            💾 Salvar Pipeline Atual ({pipeline.length} ações)
                        </button>
                    )}

                    {/* Templates List */}
                    {isLoading ? (
                        <div className="text-center py-12">
                            <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto"></div>
                            <p className="mt-4 text-gray-600">Carregando templates...</p>
                        </div>
                    ) : templates.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                            <p>Nenhum template salvo ainda</p>
                            <p className="text-sm mt-2">Crie ações no editor e salve como template</p>
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-2 gap-4">
                            {templates.map((template) => (
                                <div
                                    key={template.id}
                                    className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                                >
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1">
                                            <h4 className="font-bold text-lg">{template.name}</h4>
                                            {template.description && (
                                                <p className="text-sm text-gray-600 mt-1">
                                                    {template.description}
                                                </p>
                                            )}
                                        </div>
                                        {template.isMine && (
                                            <button
                                                onClick={() => deleteTemplate(template.id)}
                                                className="text-red-500 hover:text-red-700"
                                                title="Deletar"
                                            >
                                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                                    <path
                                                        fillRule="evenodd"
                                                        d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                                        clipRule="evenodd"
                                                    />
                                                </svg>
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
                                        <span>📝 {template.actionCount} ações</span>
                                        {template.isPublic && <span className="text-blue-600">🌐 Público</span>}
                                        {!template.isMine && <span className="text-purple-600">👥 Compartilhado</span>}
                                    </div>

                                    <button
                                        onClick={() => onApplyTemplate?.(template.id)}
                                        className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium"
                                    >
                                        Aplicar Template
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
