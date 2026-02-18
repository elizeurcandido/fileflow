'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { billingApi, CreditPackage, Invoice, Subscription } from '@/lib/api/billing';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export default function BillingPage() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [creditsBalance, setCreditsBalance] = useState(0);
    const [packages, setPackages] = useState<CreditPackage[]>([]);
    const [buyingId, setBuyingId] = useState<string | null>(null);

    useEffect(() => {
        void loadData();
    }, []);

    async function loadData() {
        try {
            setLoading(true);
            setError(null);

            const [sub, inv, balance, packs] = await Promise.all([
                billingApi.getSubscription(),
                billingApi.getInvoices(),
                billingApi.getCreditsBalance(),
                billingApi.getCreditPackages(),
            ]);

            setSubscription(sub);
            setInvoices(inv);
            setCreditsBalance(balance);
            setPackages(packs);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao carregar billing');
        } finally {
            setLoading(false);
        }
    }

    async function handleBuy(pkg: CreditPackage) {
        try {
            setBuyingId(pkg.id);
            const checkoutUrl = await billingApi.startCreditsCheckout(pkg.id);
            window.location.href = checkoutUrl;
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Erro ao iniciar checkout');
        } finally {
            setBuyingId(null);
        }
    }

    if (loading) {
        return <div className="min-h-screen bg-gray-50 p-8 text-center text-gray-600">Carregando billing...</div>;
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-6xl space-y-6">
                <header className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Billing</h1>
                        <p className="text-sm text-gray-600">Plano atual, créditos e histórico financeiro.</p>
                    </div>
                    <Link href="/dashboard" className="text-sm text-primary-600 hover:underline">
                        Voltar ao dashboard
                    </Link>
                </header>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                <section className="rounded-lg bg-white p-5 shadow-sm">
                    <h2 className="text-lg font-semibold text-gray-900">Assinatura</h2>
                    <p className="mt-2 text-sm text-gray-700">
                        Plano: <strong>{subscription?.plan?.name || 'Free'}</strong> • Status: <strong>{subscription?.status || 'N/A'}</strong>
                    </p>
                    <p className="mt-1 text-sm text-gray-700">
                        Valor: <strong>{currency.format(subscription?.plan?.price || 0)}</strong> / mês
                    </p>
                    <p className="mt-1 text-sm text-gray-700">
                        Créditos atuais: <strong>{creditsBalance}</strong>
                    </p>
                </section>

                <section className="rounded-lg bg-white p-5 shadow-sm">
                    <h2 className="mb-3 text-lg font-semibold text-gray-900">Pacotes de créditos</h2>
                    <div className="grid gap-3 md:grid-cols-3">
                        {packages.map((pkg) => (
                            <div key={pkg.id} className="rounded border p-4">
                                <p className="text-sm text-gray-500">{pkg.name}</p>
                                <p className="mt-1 text-2xl font-bold text-gray-900">{pkg.credits}</p>
                                <p className="text-sm text-gray-700">{currency.format(pkg.price)}</p>
                                <button
                                    onClick={() => handleBuy(pkg)}
                                    disabled={buyingId === pkg.id}
                                    className="mt-3 rounded bg-primary-600 px-3 py-2 text-sm text-white hover:bg-primary-700 disabled:opacity-50"
                                >
                                    {buyingId === pkg.id ? 'Processando...' : 'Comprar'}
                                </button>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="overflow-hidden rounded-lg bg-white shadow-sm">
                    <div className="border-b px-5 py-4">
                        <h2 className="text-lg font-semibold text-gray-900">Faturas</h2>
                    </div>
                    {invoices.length === 0 ? (
                        <div className="p-5 text-sm text-gray-600">Nenhuma fatura disponível.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs uppercase text-gray-500">Data</th>
                                        <th className="px-4 py-3 text-left text-xs uppercase text-gray-500">Valor</th>
                                        <th className="px-4 py-3 text-left text-xs uppercase text-gray-500">Status</th>
                                        <th className="px-4 py-3 text-left text-xs uppercase text-gray-500">Arquivo</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {invoices.map((invoice) => (
                                        <tr key={invoice.id}>
                                            <td className="px-4 py-3 text-sm text-gray-700">
                                                {new Date(invoice.created * 1000).toLocaleDateString('pt-BR')}
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-700">{currency.format(invoice.amount)}</td>
                                            <td className="px-4 py-3 text-sm text-gray-700">{invoice.status}</td>
                                            <td className="px-4 py-3 text-sm text-gray-700">
                                                {invoice.pdfUrl ? (
                                                    <a href={invoice.pdfUrl} className="text-primary-600 hover:underline" target="_blank" rel="noreferrer">
                                                        PDF
                                                    </a>
                                                ) : (
                                                    '-'
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}
