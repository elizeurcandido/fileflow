'use client';

import Link from 'next/link';
import { FileText, Files, History, KeyRound, Settings, Users, Wallet, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';

const cards = [
    { title: 'Arquivos', description: 'Visualize e baixe arquivos processados.', href: '/dashboard/files', icon: Files },
    { title: 'Jobs', description: 'Acompanhe status, erros e reprocessamentos.', href: '/dashboard/jobs', icon: History },
    { title: 'Time', description: 'Gerencie membros e permissões.', href: '/dashboard/team', icon: Users },
    { title: 'Billing', description: 'Plano, créditos e faturas.', href: '/billing', icon: Wallet },
    { title: 'API Hub', description: 'Crie chaves e monitore uso da API.', href: '/api-hub', icon: KeyRound },
    { title: 'Configurações', description: 'Atualize dados da conta.', href: '/dashboard/settings', icon: Settings },
];

export default function DashboardPage() {
    const { user, logout } = useAuth();

    return (
        <div className="min-h-screen bg-gray-50">
            <header className="border-b bg-white">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
                    <div className="flex items-center gap-2">
                        <FileText className="h-8 w-8 text-primary-600" />
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">FileFlow</h1>
                            <p className="text-xs text-gray-500">{user?.email || 'Conta ativa'}</p>
                        </div>
                    </div>

                    <nav className="flex items-center gap-4">
                        <Link href="/studio" className="text-sm text-gray-700 hover:text-gray-900">Studio</Link>
                        <Link href="/docs" className="text-sm text-gray-700 hover:text-gray-900">Docs</Link>
                        <button onClick={logout} className="inline-flex items-center gap-1 text-sm text-gray-700 hover:text-gray-900">
                            <LogOut className="h-4 w-4" />
                            Sair
                        </button>
                    </nav>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-8">
                <div className="mb-8">
                    <h2 className="text-3xl font-bold text-gray-900">Painel principal</h2>
                    <p className="mt-1 text-gray-600">Todas as áreas foram conectadas para fluxo contínuo de uso.</p>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {cards.map((card) => (
                        <Link
                            key={card.href}
                            href={card.href}
                            className="rounded-xl border bg-white p-5 shadow-sm transition hover:shadow-md"
                        >
                            <div className="mb-3 inline-flex rounded-lg bg-primary-50 p-2 text-primary-700">
                                <card.icon className="h-5 w-5" />
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900">{card.title}</h3>
                            <p className="mt-1 text-sm text-gray-600">{card.description}</p>
                        </Link>
                    ))}
                </div>
            </main>
        </div>
    );
}
