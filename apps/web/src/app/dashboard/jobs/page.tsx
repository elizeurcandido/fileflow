'use client';

import JobsHistoryView from '@/components/history/JobsHistoryView';

export default function DashboardJobsPage() {
    return (
        <JobsHistoryView
            title="Jobs e Processamentos"
            backHref="/dashboard"
            backLabel="Voltar ao dashboard"
        />
    );
}
