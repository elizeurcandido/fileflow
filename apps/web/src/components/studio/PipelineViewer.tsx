'use client';

import type { PipelineAction } from '@/hooks/usePDFEditor';

interface PipelineViewerProps {
    actions: PipelineAction[];
    currentIndex: number;
}

export default function PipelineViewer({ actions, currentIndex }: PipelineViewerProps) {
    if (actions.length === 0) {
        return (
            <div className="w-80 bg-white border-l border-gray-200 p-6">
                <h3 className="text-lg font-bold mb-4">Pipeline de Ações</h3>
                <div className="text-center text-gray-400 py-12">
                    <svg className="w-16 h-16 mx-auto mb-4" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                        <path
                            fillRule="evenodd"
                            d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"
                            clipRule="evenodd"
                        />
                    </svg>
                    <p className="text-sm">Nenhuma ação ainda</p>
                    <p className="text-xs mt-1">Edite as páginas para criar um pipeline</p>
                </div>
            </div>
        );
    }

    const getActionIcon = (type: string) => {
        switch (type) {
            case 'ROTATE':
                return '🔄';
            case 'DELETE':
                return '❌';
            case 'CROP':
                return '✂️';
            case 'REORDER':
                return '🔀';
            default:
                return '📝';
        }
    };

    const getActionColor = (type: string) => {
        switch (type) {
            case 'ROTATE':
                return 'bg-blue-100 text-blue-800';
            case 'DELETE':
                return 'bg-red-100 text-red-800';
            case 'CROP':
                return 'bg-green-100 text-green-800';
            case 'REORDER':
                return 'bg-purple-100 text-purple-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <div className="w-80 bg-white border-l border-gray-200 p-6 overflow-auto">
            <div className="mb-6">
                <h3 className="text-lg font-bold flex items-center justify-between">
                    Pipeline de Ações
                    <span className="text-sm font-normal text-gray-500">
                        {actions.length} {actions.length === 1 ? 'ação' : 'ações'}
                    </span>
                </h3>
            </div>

            <div className="space-y-3">
                {actions.map((action, idx) => (
                    <div
                        key={action.id}
                        className={`p-3 rounded-lg border-2 transition-all ${idx <= currentIndex
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-gray-200 bg-gray-50 opacity-50'
                            }`}
                    >
                        <div className="flex items-start gap-3">
                            <span className="text-2xl">{getActionIcon(action.type)}</span>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <span
                                        className={`text-xs font-semibold px-2 py-1 rounded ${getActionColor(
                                            action.type
                                        )}`}
                                    >
                                        {action.type}
                                    </span>
                                    <span className="text-xs text-gray-500">
                                        #{idx + 1}
                                    </span>
                                </div>
                                <p className="text-sm text-gray-700 truncate">{action.description}</p>
                                <p className="text-xs text-gray-400 mt-1">
                                    {new Date(action.timestamp).toLocaleTimeString('pt-BR')}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {currentIndex < actions.length - 1 && (
                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-800">
                    ⚠️ Existem {actions.length - currentIndex - 1} ação(ões) desfeita(s)
                </div>
            )}
        </div>
    );
}
