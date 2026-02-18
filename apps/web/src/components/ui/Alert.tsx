import { ReactNode } from 'react';
import { AlertCircle, CheckCircle, Info, XCircle, X } from 'lucide-react';

export interface AlertProps {
    type?: 'success' | 'error' | 'warning' | 'info';
    title?: string;
    message: string | ReactNode;
    onClose?: () => void;
}

export function Alert({ type = 'info', title, message, onClose }: AlertProps) {
    const styles = {
        success: {
            bg: 'bg-green-50 border-green-200',
            icon: 'text-green-600',
            text: 'text-green-900',
            Icon: CheckCircle,
        },
        error: {
            bg: 'bg-red-50 border-red-200',
            icon: 'text-red-600',
            text: 'text-red-900',
            Icon: XCircle,
        },
        warning: {
            bg: 'bg-yellow-50 border-yellow-200',
            icon: 'text-yellow-600',
            text: 'text-yellow-900',
            Icon: AlertCircle,
        },
        info: {
            bg: 'bg-blue-50 border-blue-200',
            icon: 'text-blue-600',
            text: 'text-blue-900',
            Icon: Info,
        },
    };

    const { bg, icon, text, Icon } = styles[type];

    return (
        <div className={`rounded-lg border p-4 ${bg}`}>
            <div className="flex items-start gap-3">
                <Icon className={`w-5 h-5 flex-shrink-0 mt-0.5 ${icon}`} />

                <div className="flex-1">
                    {title && (
                        <h3 className={`font-semibold mb-1 ${text}`}>{title}</h3>
                    )}
                    <div className={`text-sm ${text}`}>{message}</div>
                </div>

                {onClose && (
                    <button
                        onClick={onClose}
                        className={`flex-shrink-0 ${icon} hover:opacity-70 transition-opacity`}
                    >
                        <X className="w-4 h-4" />
                    </button>
                )}
            </div>
        </div>
    );
}
