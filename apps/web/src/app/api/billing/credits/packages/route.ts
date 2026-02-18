import { NextResponse } from 'next/server';
import { headers, cookies } from 'next/headers';

function getApiBaseUrl() {
    const rawUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const trimmed = rawUrl.replace(/\/+$/, '');
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

export async function GET() {
    try {
        const apiBaseUrl = getApiBaseUrl();

        const headersList = headers();
        const authToken = headersList.get('authorization') || '';
        const cookieStore = cookies();
        const tokenFromCookie = cookieStore.get('token')?.value || cookieStore.get('access_token')?.value;

        const bearerToken = authToken || (tokenFromCookie ? `Bearer ${tokenFromCookie}` : '');

        const response = await fetch(`${apiBaseUrl}/billing/credits/packages`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': bearerToken,
            },
        });

        const data = await response.json();

        if (!response.ok) {
            return NextResponse.json(data, { status: response.status });
        }

        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json(
            { error: 'Erro ao buscar pacotes de créditos', details: error.message },
            { status: 500 }
        );
    }
}
