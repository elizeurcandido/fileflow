import { Component, ReactNode } from 'react';

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error?: Error;
}

class ChartErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: any) {
        console.error('Chart Error:', error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return this.props.fallback || (
                <div className="flex items-center justify-center py-8 px-4 bg-red-50 rounded-lg border border-red-200">
                    <div className="text-center">
                        <p className="text-red-800 font-semibold">Erro ao carregar gráfico</p>
                        <p className="text-red-600 text-sm mt-1">Por favor, tente recarregar a página</p>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ChartErrorBoundary;
