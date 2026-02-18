import Stripe from 'stripe';
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

function getApiBaseUrl() {
  const rawUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
  const trimmed = rawUrl.replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

export async function POST(req: Request) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecretKey) {
      return NextResponse.json({ error: 'Missing STRIPE_SECRET_KEY' }, { status: 500 });
    }

    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: '2023-10-16',
    });

    const sig = headers().get('stripe-signature');
    if (!sig) {
      return NextResponse.json({ error: 'Missing stripe-signature' }, { status: 400 });
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json({ error: 'Missing STRIPE_WEBHOOK_SECRET' }, { status: 500 });
    }

    // Keep raw body to preserve Stripe signature validation.
    const body = await req.text();
    const event = stripe.webhooks.constructEvent(body, sig, webhookSecret);

    const backendResponse = await fetch(`${getApiBaseUrl()}/webhooks/stripe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': sig,
      },
      body,
    });

    const backendText = await backendResponse.text();
    if (!backendResponse.ok) {
      return NextResponse.json(
        {
          error: 'Backend webhook processing failed',
          details: backendText || 'No backend details',
        },
        { status: backendResponse.status },
      );
    }

    let backendPayload: any = {};
    try {
      backendPayload = backendText ? JSON.parse(backendText) : {};
    } catch {
      backendPayload = { raw: backendText };
    }

    return NextResponse.json(
      { received: true, type: event.type, backend: backendPayload },
      { status: 200 },
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Webhook error' },
      { status: 400 },
    );
  }
}
