import { apiClient } from './client';

interface Plan {
    id: string;
    name: string;
    slug: string;
    price: number;
    maxFilesPerDay: number;
    maxFileSize: number;
    retentionDays: number;
}

export interface Subscription {
    status: 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED';
    currentPeriodEnd: string;
    plan: Plan;
}

export interface Invoice {
    id: string;
    amount: number;
    status: 'paid' | 'open' | 'void' | 'uncollectible';
    created: number;
    paidAt?: string;
    pdfUrl?: string;
    receiptUrl?: string;
    description?: string;
}

export interface CreditPackage {
    id: string;
    name: string;
    credits: number;
    price: number;
    bonus: number;
    popular?: boolean;
}

interface SubscriptionResponse {
    success: boolean;
    subscription: Subscription | null;
}

interface InvoicesResponse {
    success: boolean;
    invoices: Invoice[];
}

interface CreditsBalanceResponse {
    success: boolean;
    balance: number;
}

interface CreditPackagesResponse {
    success: boolean;
    packages: CreditPackage[];
}

interface CheckoutCreditsResponse {
    success: boolean;
    checkoutUrl: string;
}

export const billingApi = {
    async getSubscription() {
        const response = await apiClient.get<SubscriptionResponse>('/billing/subscription');
        return response.subscription;
    },

    async getInvoices() {
        const response = await apiClient.get<InvoicesResponse>('/billing/invoices');
        return response.invoices || [];
    },

    async getCreditsBalance() {
        const response = await apiClient.get<CreditsBalanceResponse>('/billing/credits/balance');
        return response.balance || 0;
    },

    async getCreditPackages() {
        const response = await apiClient.get<CreditPackagesResponse>('/billing/credits/packages');
        return response.packages || [];
    },

    async startCreditsCheckout(packageId: string) {
        const response = await apiClient.post<CheckoutCreditsResponse>('/billing/checkout/credits', { packageId });
        return response.checkoutUrl;
    },
};
