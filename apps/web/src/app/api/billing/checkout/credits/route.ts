import { NextResponse } from 'next/server';
import { headers, cookies } from 'next/headers';

function getApiBaseUrl() {
    const rawUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const trimmed = rawUrl.replace(/\/+$/, '');
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

/**
 * POST /api/billing/checkout/credits
 * Proxies the credit checkout request to the NestJS backend (BillingCheckoutController).
 */
export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { packageId } = body;

        if (!packageId) {
            return NextResponse.json(
                { error: 'packageId é obrigatório' },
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

        const response = await fetch(`${apiBaseUrl}/billing/checkout/credits`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': bearerToken,
            },
            body: JSON.stringify({ packageId }),
        });

        const data = await response.json();

        if (!response.ok) {
            console.error(`❌ Backend checkout error: ${response.status}`, data);
            return NextResponse.json(data, { status: response.status });
        }

        return NextResponse.json(data);
    } catch (error: any) {
        console.error('[CREDITS_CHECKOUT_PROXY_ERROR]', error);
        return NextResponse.json(
            { error: 'Erro ao criar checkout', details: error.message },
            { status: 500 }
        );
    }
}
