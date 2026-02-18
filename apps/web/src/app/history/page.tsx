'use client';

import JobsHistoryView from '@/components/history/JobsHistoryView';

export default function HistoryPage() {
    return (
        <JobsHistoryView
            title="Histórico Completo"
            backHref="/dashboard"
            backLabel="Voltar ao dashboard"
        />
    );
}
