'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface Plan {
    id: string;
    name: string;
    slug: string;
    priceMonthly: number;
    priceYearly: number;
    features: string[];
}

interface CurrentPlan {
    slug: string;
}

interface UpgradeModalProps {
    currentPlan: CurrentPlan;
    onClose: () => void;
    onUpgrade: () => void;
}

const PLANS: Plan[] = [
    {
        id: 'plan_pro',
        name: 'PRO',
        slug: 'pro',
        priceMonthly: 29.99,
        priceYearly: 29.99 * 12 * 0.83, // 17% desconto (299.88)
        features: [
            'Arquivos ilimitados/dia',
            'Até 200MB por arquivo',
            'Retenção de 7 dias',
            'OCR incluído',
            'Templates salvos',
            'Batch processing',
            'Prioridade na fila',
            'Suporte prioritário',
        ],
    },
    {
        id: 'plan_business',
        name: 'BUSINESS',
        slug: 'business',
        priceMonthly: 99.99,
        priceYearly: 99.99 * 12 * 0.83, // 17% desconto (996.88)
        features: [
            'Tudo do PRO +',
            'Até 500MB por arquivo',
            'Retenção de 30 dias',
            'API ilimitada',
            'Webhooks',
            'Prioridade máxima',
            'Suporte dedicado 24/7',
            'SLA garantido',
        ],
    },
];

// Helper function to determine plan hierarchy level
function getPlanLevel(plan: Plan): number {
    if (plan.slug === 'free') return 0;
    if (plan.slug === 'pro') return 1;
    if (plan.slug === 'business') return 2;
    return -1;
}

function getPlanLevelBySlug(slug: string): number {
    if (slug === 'free') return 0;
    if (slug === 'pro') return 1;
    if (slug === 'business') return 2;
    return -1;
}

export default function UpgradeModal({ currentPlan, onClose, onUpgrade }: UpgradeModalProps) {
    const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
    const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
    const [loading, setLoading] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Garantir renderização apenas no cliente para evitar problemas de SSR
    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    // Show plans at or above current plan level (more future-proof)
    const availablePlans = PLANS.filter(p =>
        getPlanLevel(p) >= getPlanLevelBySlug(currentPlan.slug)
    );

    const getPrice = (plan: Plan) => {
        return billingPeriod === 'yearly' ? plan.priceYearly : plan.priceMonthly;
    };

    const getSavings = (plan: Plan) => {
        return (plan.priceMonthly * 12) - plan.priceYearly;
    };

    const handleUpgrade = async () => {
        if (!selectedPlan) return;

        setLoading(true);
        setError(null);

        try {
            const response = await fetch('/api/billing/checkout/subscription', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    planId: selectedPlan.id,
                    billingPeriod,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                // Enhanced error handling with specific messages
                let errorMessage = 'Erro ao processar upgrade. Tente novamente.';

                if (data?.code === 'payment_method_required') {
                    errorMessage = 'Nenhum método de pagamento cadastrado. Por favor adicione um cartão.';
                } else if (data?.code === 'card_declined') {
                    errorMessage = 'O pagamento foi recusado. Verifique os dados do cartão ou tente outro método.';
                } else if (data?.code === 'already_subscribed' || data?.message?.includes('already subscribed')) {
                    errorMessage = 'Você já está neste plano.';
                } else if (data?.message) {
                    errorMessage = data.message;
                }

                throw new Error(errorMessage);
            }

            if (data?.checkoutUrl) {
                window.location.href = data.checkoutUrl;
                return;
            }

            // Fallback de segurança
            onUpgrade();
        } catch (err: any) {
            console.error('Erro ao fazer upgrade:', err);
            setError(err.message || 'Não foi possível completar o upgrade. Tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    // Não renderizar no servidor ou antes da montagem
    if (!mounted) return null;

    // Usar Portal para renderizar o modal no body
    return createPortal(
        <div
            className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm"
            onClick={(e) => {
                // Fechar ao clicar no backdrop
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
                role="dialog"
                aria-modal="true"
                aria-labelledby="upgrade-modal-title"
            >
                {/* Header */}
                <div className="sticky top-0 bg-white border-b border-slate-200 p-6 flex items-center justify-between z-10">
                    <div>
                        <h2 id="upgrade-modal-title" className="text-2xl font-bold text-slate-900">
                            Fazer Upgrade
                        </h2>
                        <p className="text-slate-600 mt-1">Escolha o melhor plano para você</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-slate-400 hover:text-slate-600 transition-colors"
                        aria-label="Fechar modal"
                    >
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Billing Period Toggle */}
                <div className="p-6 bg-slate-50 border-b border-slate-200">
                    <div className="flex items-center justify-center gap-4">
                        <button
                            onClick={() => setBillingPeriod('monthly')}
                            className={`px-6 py-3 rounded-lg font-semibold transition-all ${billingPeriod === 'monthly'
                                ? 'bg-blue-600 text-white shadow-lg'
                                : 'bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                            aria-pressed={billingPeriod === 'monthly'}
                        >
                            Mensal
                        </button>
                        <button
                            onClick={() => setBillingPeriod('yearly')}
                            className={`px-6 py-3 rounded-lg font-semibold transition-all relative ${billingPeriod === 'yearly'
                                ? 'bg-blue-600 text-white shadow-lg'
                                : 'bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                            aria-pressed={billingPeriod === 'yearly'}
                        >
                            Anual
                            <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                                17% OFF
                            </span>
                        </button>
                    </div>
                </div>

                {/* Plans Grid */}
                <div className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {availablePlans.map((plan) => {
                            const isCurrentPlan = plan.slug === currentPlan.slug;
                            return (
                                <div
                                    key={plan.id}
                                    onClick={() => {
                                        if (isCurrentPlan) return; // Prevent selecting current plan
                                        setSelectedPlan(plan);
                                    }}
                                    className={`rounded-2xl p-6 transition-all relative ${isCurrentPlan
                                        ? 'bg-gray-50 border-2 border-gray-300 opacity-60 cursor-not-allowed'
                                        : selectedPlan?.id === plan.id
                                            ? 'bg-blue-50 border-2 border-blue-600 shadow-lg cursor-pointer'
                                            : 'bg-white border-2 border-slate-200 hover:border-blue-300 cursor-pointer'
                                        }`}
                                    role="button"
                                    tabIndex={isCurrentPlan ? -1 : 0}
                                    onKeyDown={(e) => {
                                        if (isCurrentPlan) return;
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            setSelectedPlan(plan);
                                        }
                                    }}
                                    aria-disabled={isCurrentPlan}
                                    aria-label={`Selecionar plano ${plan.name} ${billingPeriod === 'monthly' ? 'mensal' : 'anual'}`}
                                >
                                    {/* Current Plan Badge */}
                                    {isCurrentPlan && (
                                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-slate-700 text-white text-xs px-3 py-1 rounded-full font-medium">
                                            Plano Atual
                                        </div>
                                    )}
                                    {/* Plan Header */}
                                    <div className="text-center mb-6">
                                        <h3 className="text-2xl font-bold text-slate-900">{plan.name}</h3>
                                        <div className="mt-4 flex items-baseline justify-center gap-3">
                                            <span className="text-4xl font-bold text-slate-900">
                                                R$ {getPrice(plan).toFixed(2)}
                                            </span>
                                            <span className="text-slate-600">
                                                /{billingPeriod === 'monthly' ? 'mês' : 'ano'}
                                            </span>
                                            {billingPeriod === 'yearly' && (
                                                <span className="text-xl text-slate-400 line-through">
                                                    R$ {(plan.priceMonthly * 12).toFixed(2)}
                                                </span>
                                            )}
                                        </div>
                                        {billingPeriod === 'yearly' && (
                                            <p className="text-sm text-green-600 font-semibold mt-2">
                                                Economize R$ {getSavings(plan).toFixed(2)}/ano
                                            </p>
                                        )}
                                    </div>

                                    {/* Features List */}
                                    <ul className="space-y-3">
                                        {plan.features.map((feature, idx) => (
                                            <li key={idx} className="flex items-start gap-3">
                                                <svg
                                                    className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M5 13l4 4L19 7"
                                                    />
                                                </svg>
                                                <span className="text-slate-700">{feature}</span>
                                            </li>
                                        ))}
                                    </ul>

                                    {/* Select Indicator */}
                                    {selectedPlan?.id === plan.id && !isCurrentPlan && (
                                        <div className="mt-6 text-center">
                                            <span className="inline-block bg-blue-600 text-white px-4 py-2 rounded-full text-sm font-semibold">
                                                ✓ Selecionado
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mx-6 mb-4">
                        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
                            <div className="flex items-start gap-3">
                                <svg
                                    className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                </svg>
                                <div className="flex-1">
                                    <p className="text-sm font-semibold text-red-800">Erro ao processar upgrade</p>
                                    <p className="text-sm text-red-700 mt-1">{error}</p>
                                </div>
                                <button
                                    onClick={() => setError(null)}
                                    className="text-red-500 hover:text-red-700"
                                    aria-label="Fechar mensagem de erro"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Footer */}
                <div className="sticky bottom-0 bg-white border-t border-slate-200 p-6">
                    <div className="flex items-center justify-between">
                        <div>
                            {selectedPlan && (
                                <p className="text-slate-600">
                                    Total: <span className="text-2xl font-bold text-slate-900">
                                        R$ {getPrice(selectedPlan).toFixed(2)}
                                    </span>
                                    {billingPeriod === 'yearly' && (
                                        <span className="text-sm text-slate-600 ml-2">
                                            (R$ {(getPrice(selectedPlan) / 12).toFixed(2)}/mês)
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={onClose}
                                disabled={loading}
                                className="px-6 py-3 rounded-lg font-semibold text-slate-700 hover:bg-slate-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleUpgrade}
                                disabled={!selectedPlan || loading}
                                className="px-8 py-3 rounded-lg font-semibold bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                            >
                                {loading && (
                                    <svg
                                        className="animate-spin h-5 w-5 text-white"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        ></circle>
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                    </svg>
                                )}
                                {loading ? 'Processando...' : 'Confirmar Upgrade'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
