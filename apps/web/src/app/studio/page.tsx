import dynamic from 'next/dynamic';

// Importar componente client com SSR desabilitado
const StudioClient = dynamic(() => import('./StudioClient'), {
    ssr: false,
    loading: () => (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
            <div className="text-center">
                <div className="animate-spin w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
                <p className="text-gray-600">Carregando Studio...</p>
            </div>
        </div>
    ),
});

export default function StudioPage() {
    return <StudioClient />;
}
