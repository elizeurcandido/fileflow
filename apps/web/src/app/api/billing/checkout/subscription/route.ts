import { NextResponse } from 'next/server';
import { headers, cookies } from 'next/headers';

function getApiBaseUrl() {
    const rawUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const trimmed = rawUrl.replace(/\/+$/, '');
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

/**
 * POST /api/billing/checkout/subscription
 * Proxies the subscription checkout request to the NestJS backend (BillingCheckoutController).
 */
export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { planId, billingPeriod } = body;

        if (!planId || !billingPeriod) {
            return NextResponse.json(
                { error: 'planId e billingPeriod são obrigatórios' },
                { status: 400 }
            );
        }

        const apiBaseUrl = getApiBaseUrl();

        // Forward the auth token from the incoming request
        const headersList = headers();
        const authToken = headersList.get('authorization') || '';
        const cookieStore = cookies();
        const tokenFromCookie = cookieStore.get('token')?.value || cookieStore.get('access_token')?.value;

        const bearerToken = authToken || (tokenFromCookie ? `Bearer ${tokenFromCookie}` : '');

        const response = await fetch(`${apiBaseUrl}/billing/checkout/subscription`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': bearerToken,
            },
            body: JSON.stringify({ planId, billingPeriod }),
        });

        const data = await response.json();

        if (!response.ok) {
            console.error(`❌ Backend subscription checkout error: ${response.status}`, data);
            return NextResponse.json(data, { status: response.status });
        }

        return NextResponse.json(data);
    } catch (error: any) {
        console.error('[SUBSCRIPTION_CHECKOUT_PROXY_ERROR]', error);
        return NextResponse.json(
            { error: 'Erro ao criar checkout', details: error.message },
            { status: 500 }
        );
    }
}
