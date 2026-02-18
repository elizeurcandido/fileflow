'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import ChartErrorBoundary from '@/components/ChartErrorBoundary';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/formatters';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend
);

// ============================================================================
// TypeScript Interfaces
// ============================================================================

interface OverviewData {
    users: { total: number; growth: number };
    teams: { total: number; growth: number };
    subscriptions: { active: number; growth: number };
    revenue: { total: number; monthly: number; growth: number };
    jobs: { total: number; today: number; successRate: number };
    storage: { used: number; usedGB: number };
}

interface DailyRevenue {
    date: string;
    revenue: number;
    transactions: number;
}

interface RevenueByPlan {
    plan: string;
    subscriptions: number;
    revenue: number;
}

interface RevenueData {
    daily: DailyRevenue[];
    byPlan: RevenueByPlan[];
    mrr: number;
}

interface UsersByPlan {
    plan: string;
    users: number;
    teams: number;
}

interface NewUsersByDay {
    date: string;
    count: number;
}

interface UsersData {
    byPlan: UsersByPlan[];
    newUsers: NewUsersByDay[];
    activeUsers: number;
}

interface JobsByType {
    type: string;
    count: number;
}

interface JobsByStatus {
    status: string;
    count: number;
}

interface AvgProcessingTime {
    type: string;
    avgSeconds: number;
    totalJobs: number;
}

interface JobsData {
    byType: JobsByType[];
    byStatus: JobsByStatus[];
    avgProcessingTime: AvgProcessingTime[];
}

interface TrialMetrics {
    total: number;
    converted: number;
    conversionRate: number;
}

interface ConversionsData {
    trials: TrialMetrics;
    upgrades: number;
    downgrades: number;
    churn: number;
}

interface UsageByPlan {
    plan: string;
    activeTeams: number;
    totalJobs: number;
    totalGB: number;
    avgProcessingTime: number;
}

interface SystemData {
    cpu: {
        cores: number;
        model: string;
        usage: number[];
    };
    memory: {
        total: number;
        free: number;
        used: number;
        usagePercent: number;
    };
    uptime: number;
}

interface DataState<T> {
    data: T | null;
    loading: boolean;
    error: string | null;
}

// ============================================================================
// Component
// ============================================================================

export default function AdminDashboard() {
    const [period, setPeriod] = useState(30);

    // Individual state for each data section
    const [overview, setOverview] = useState<DataState<OverviewData>>({
        data: null,
        loading: true,
        error: null,
    });
    const [revenue, setRevenue] = useState<DataState<RevenueData>>({
        data: null,
        loading: true,
        error: null,
    });
    const [users, setUsers] = useState<DataState<UsersData>>({
        data: null,
        loading: true,
        error: null,
    });
    const [jobs, setJobs] = useState<DataState<JobsData>>({
        data: null,
        loading: true,
        error: null,
    });
    const [conversions, setConversions] = useState<DataState<ConversionsData>>({
        data: null,
        loading: true,
        error: null,
    });
    const [usageByPlan, setUsageByPlan] = useState<DataState<UsageByPlan[]>>({
        data: null,
        loading: true,
        error: null,
    });
    const [system, setSystem] = useState<DataState<SystemData>>({
        data: null,
        loading: true,
        error: null,
    });

    const loadDashboardData = useCallback(async () => {
        // Reset all to loading state
        setOverview((prev) => ({ ...prev, loading: true, error: null }));
        setRevenue((prev) => ({ ...prev, loading: true, error: null }));
        setUsers((prev) => ({ ...prev, loading: true, error: null }));
        setJobs((prev) => ({ ...prev, loading: true, error: null }));
        setConversions((prev) => ({ ...prev, loading: true, error: null }));
        setUsageByPlan((prev) => ({ ...prev, loading: true, error: null }));
        setSystem((prev) => ({ ...prev, loading: true, error: null }));

        // Use Promise.allSettled to prevent one failure from breaking everything
        const results = await Promise.allSettled([
            fetch('/api/admin/dashboard').then((r) => r.json()),
            fetch(`/api/admin/revenue?days=${period}`).then((r) => r.json()),
            fetch('/api/admin/users').then((r) => r.json()),
            fetch(`/api/admin/jobs?days=${period}`).then((r) => r.json()),
            fetch('/api/admin/conversions').then((r) => r.json()),
            fetch(`/api/admin/usage-by-plan?days=${period}`).then((r) => r.json()),
            fetch('/api/admin/system').then((r) => r.json()),
        ]);

        // Process each result independently
        if (results[0].status === 'fulfilled') {
            setOverview({ data: results[0].value.data, loading: false, error: null });
        } else {
            setOverview({ data: null, loading: false, error: results[0].reason?.message || 'Erro ao carregar overview' });
        }

        if (results[1].status === 'fulfilled') {
            setRevenue({ data: results[1].value.data, loading: false, error: null });
        } else {
            setRevenue({ data: null, loading: false, error: results[1].reason?.message || 'Erro ao carregar receita' });
        }

        if (results[2].status === 'fulfilled') {
            setUsers({ data: results[2].value.data, loading: false, error: null });
        } else {
            setUsers({ data: null, loading: false, error: results[2].reason?.message || 'Erro ao carregar usuários' });
        }

        if (results[3].status === 'fulfilled') {
            setJobs({ data: results[3].value.data, loading: false, error: null });
        } else {
            setJobs({ data: null, loading: false, error: results[3].reason?.message || 'Erro ao carregar jobs' });
        }

        if (results[4].status === 'fulfilled') {
            setConversions({ data: results[4].value.data, loading: false, error: null });
        } else {
            setConversions({ data: null, loading: false, error: results[4].reason?.message || 'Erro ao carregar conversões' });
        }

        if (results[5].status === 'fulfilled') {
            setUsageByPlan({ data: results[5].value.data, loading: false, error: null });
        } else {
            setUsageByPlan({ data: null, loading: false, error: results[5].reason?.message || 'Erro ao carregar uso' });
        }

        if (results[6].status === 'fulfilled') {
            setSystem({ data: results[6].value.data, loading: false, error: null });
        } else {
            setSystem({ data: null, loading: false, error: results[6].reason?.message || 'Erro ao carregar sistema' });
        }
    }, [period]);

    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);

    const isInitialLoading = overview.loading && revenue.loading && users.loading;

    // Memoize revenue chart data and options
    const revenueChartData = useMemo(() => {
        if (!revenue.data?.daily) return null;

        return {
            labels: revenue.data.daily.map((d) => d.date),
            datasets: [
                {
                    label: 'Receita (R$)',
                    data: revenue.data.daily.map((d) => d.revenue),
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4,
                    fill: true,
                },
            ],
        };
    }, [revenue.data]);

    const revenueChartOptions = useMemo(() => ({
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                mode: 'index' as const,
                intersect: false,
            },
        },
        scales: {
            x: { grid: { display: false } },
            y: { beginAtZero: true },
        },
        animation: { duration: 600 },
    }), []);

    // Memoize jobs chart data and options
    const jobsByTypeData = useMemo(() => {
        if (!jobs.data?.byType) return null;

        return {
            labels: jobs.data.byType.map((j) => j.type),
            datasets: [
                {
                    label: 'Total',
                    data: jobs.data.byType.map((j) => j.count),
                    backgroundColor: 'rgba(59, 130, 246, 0.8)',
                },
            ],
        };
    }, [jobs.data]);

    const jobsByStatusData = useMemo(() => {
        if (!jobs.data?.byStatus) return null;

        return {
            labels: jobs.data.byStatus.map((j) => j.status),
            datasets: [
                {
                    data: jobs.data.byStatus.map((j) => j.count),
                    backgroundColor: [
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(251, 191, 36, 0.8)',
                    ],
                },
            ],
        };
    }, [jobs.data]);

    const jobsChartOptions = useMemo(() => ({
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        animation: { duration: 500 },
    }), []);

    if (isInitialLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-slate-600 mt-4">Carregando dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900">Admin Dashboard</h1>
                        <p className="text-slate-600 mt-1">Visão completa do FileFlow</p>
                    </div>
                    <select
                        value={period}
                        onChange={(e) => setPeriod(Number(e.target.value))}
                        className="px-4 py-2 border border-slate-300 rounded-lg bg-white"
                        aria-label="Selecionar período"
                    >
                        <option value="7">Últimos 7 dias</option>
                        <option value="30">Últimos 30 dias</option>
                        <option value="90">Últimos 90 dias</option>
                    </select>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {overview.error ? (
                        <ErrorCard message="Não foi possível carregar KPIs" />
                    ) : (
                        <>
                            <KPICard
                                title="Usuários"
                                value={overview.data?.users?.total || 0}
                                growth={overview.data?.users?.growth || 0}
                                icon="👥"
                            />
                            <KPICard
                                title="Receita (mês)"
                                value={formatCurrency(overview.data?.revenue?.monthly || 0)}
                                growth={overview.data?.revenue?.growth || 0}
                                icon="💰"
                            />
                            <KPICard
                                title="Jobs Hoje"
                                value={overview.data?.jobs?.today || 0}
                                growth={0}
                                icon="⚙️"
                            />
                            <KPICard
                                title="Taxa Sucesso"
                                value={formatPercent(overview.data?.jobs?.successRate || 0)}
                                growth={0}
                                icon="✅"
                            />
                        </>
                    )}
                </div>

                {/* Revenue Chart */}
                <DataSection
                    title="Receita Diária"
                    loading={revenue.loading}
                    error={revenue.error}
                >
                    {revenueChartData && (
                        <ChartErrorBoundary>
                            <div className="h-80 w-full">
                                <Line data={revenueChartData} options={revenueChartOptions} />
                            </div>
                        </ChartErrorBoundary>
                    )}
                </DataSection>

                {/* Jobs Statistics */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Jobs por Tipo */}
                    <DataSection
                        title="Jobs por Tipo"
                        loading={jobs.loading}
                        error={jobs.error}
                    >
                        {jobsByTypeData && (
                            <ChartErrorBoundary>
                                <div className="h-72 w-full">
                                    <Bar data={jobsByTypeData} options={jobsChartOptions} />
                                </div>
                            </ChartErrorBoundary>
                        )}
                    </DataSection>

                    {/* Jobs por Status */}
                    <DataSection
                        title="Jobs por Status"
                        loading={jobs.loading}
                        error={jobs.error}
                    >
                        {jobsByStatusData && (
                            <ChartErrorBoundary>
                                <div className="h-72 w-full">
                                    <Doughnut data={jobsByStatusData} />
                                </div>
                            </ChartErrorBoundary>
                        )}
                    </DataSection>
                </div>

                {/* Conversions */}
                <DataSection
                    title="Conversões & Upgrades"
                    loading={conversions.loading}
                    error={conversions.error}
                >
                    {conversions.data && (
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <MetricBox
                                label="Taxa Conversão Trial"
                                value={`${(conversions.data.trials?.conversionRate || 0).toFixed(1)}%`}
                                subtitle={`${conversions.data.trials?.converted || 0}/${conversions.data.trials?.total || 0} convertidos`}
                            />
                            <MetricBox
                                label="Upgrades (30d)"
                                value={conversions.data.upgrades || 0}
                                subtitle="FREE → PRO/BUSINESS"
                            />
                            <MetricBox
                                label="Downgrades Pendentes"
                                value={conversions.data.downgrades || 0}
                                subtitle="Fim do ciclo"
                            />
                            <MetricBox
                                label="Churn (30d)"
                                value={conversions.data.churn || 0}
                                subtitle="Cancelamentos"
                            />
                        </div>
                    )}
                </DataSection>

                {/* Usage by Plan */}
                <DataSection
                    title="Uso por Plano"
                    loading={usageByPlan.loading}
                    error={usageByPlan.error}
                >
                    {usageByPlan.data && (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-slate-200">
                                        <th className="text-left py-3 px-4 font-semibold text-slate-700">Plano</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Times Ativos</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Total Jobs</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Storage (GB)</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Tempo Médio</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {usageByPlan.data.map((plan) => (
                                        <tr key={plan.plan} className="border-b border-slate-100 hover:bg-slate-50">
                                            <td className="py-4 px-4 font-semibold text-slate-900">{plan.plan}</td>
                                            <td className="py-4 px-4 text-right text-slate-700">{plan.activeTeams}</td>
                                            <td className="py-4 px-4 text-right text-slate-700">{plan.totalJobs.toLocaleString()}</td>
                                            <td className="py-4 px-4 text-right text-slate-700">{plan.totalGB.toFixed(2)}</td>
                                            <td className="py-4 px-4 text-right text-slate-700">{plan.avgProcessingTime.toFixed(1)}s</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </DataSection>

                {/* System Metrics */}
                <DataSection
                    title="Sistema"
                    loading={system.loading}
                    error={system.error}
                >
                    {system.data && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <MetricBox
                                label="CPU Usage (1min)"
                                value={system.data.cpu?.usage[0]?.toFixed(2) || '0'}
                                subtitle={`${system.data.cpu?.cores || 0} cores`}
                            />
                            <MetricBox
                                label="Memória"
                                value={`${system.data.memory?.usagePercent?.toFixed(1) || 0}%`}
                                subtitle={`${((system.data.memory?.used || 0) / (1024 ** 3)).toFixed(1)}GB / ${((system.data.memory?.total || 0) / (1024 ** 3)).toFixed(1)}GB`}
                            />
                            <MetricBox
                                label="Uptime"
                                value={formatUptime(system.data.uptime || 0)}
                                subtitle="Sistema ativo"
                            />
                        </div>
                    )}
                </DataSection>
            </div>
        </div>
    );
}

// ============================================================================
// Subcomponents
// ============================================================================

function KPICard({ title, value, growth, icon }: {
    title: string;
    value: string | number;
    growth: number;
    icon: string;
}) {
    const isPositive = growth >= 0;

    return (
        <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
            <div className="flex items-center justify-between mb-2">
                <span className="text-3xl">{icon}</span>
                {growth !== 0 && (
                    <span className={`text-sm font-semibold ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
                        {isPositive ? '↑' : '↓'} {Math.abs(growth).toFixed(1)}%
                    </span>
                )}
            </div>
            <p className="text-slate-600 text-sm">{title}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
        </div>
    );
}

function MetricBox({ label, value, subtitle }: {
    label: string;
    value: string | number;
    subtitle: string;
}) {
    return (
        <div>
            <p className="text-sm text-slate-600 mb-1">{label}</p>
            <p className="text-3xl font-bold text-slate-900">{value}</p>
            <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
        </div>
    );
}

function DataSection({
    title,
    loading,
    error,
    children
}: {
    title: string;
    loading: boolean;
    error: string | null;
    children: React.ReactNode;
}) {
    return (
        <div className="bg-white rounded-2xl shadow-lg p-6 border border-slate-200">
            <h3 className="text-xl font-bold text-slate-900 mb-4">{title}</h3>
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
            ) : error ? (
                <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded">
                    <p className="text-sm font-semibold text-red-800">Erro ao carregar dados</p>
                    <p className="text-sm text-red-700 mt-1">{error}</p>
                </div>
            ) : (
                children
            )}
        </div>
    );
}

function ErrorCard({ message }: { message: string }) {
    return (
        <div className="col-span-full bg-red-50 border-l-4 border-red-500 p-4 rounded-lg">
            <p className="text-sm font-semibold text-red-800">{message}</p>
        </div>
    );
}

function formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    return `${days}d ${hours}h`;
}
