'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';

const plans = [
    {
        name: 'Free',
        price: { monthly: 0, yearly: 0 },
        description: 'Perfect for trying out FileFlow',
        features: [
            '10 files per month',
            '5MB max file size',
            '24 hours retention',
            'Basic operations',
            'Community support'
        ],
        cta: 'Get Started',
        popular: false
    },
    {
        name: 'Pro',
        price: { monthly: 29, yearly: 290 },
        description: 'For professionals and small teams',
        features: [
            '500 files per month',
            '50MB max file size',
            '30 days retention',
            'All operations + OCR',
            'API access',
            'Priority support',
            'Team collaboration (5 members)',
            'Advanced analytics'
        ],
        cta: 'Start Free Trial',
        popular: true
    },
    {
        name: 'Business',
        price: { monthly: 99, yearly: 990 },
        description: 'For growing businesses',
        features: [
            'Unlimited files',
            '100MB max file size',
            '365 days retention',
            'All operations + AI features',
            'Full API access',
            'Dedicated support',
            'Unlimited team members',
            'Custom webhooks',
            'SLA guarantee',
            'Advanced security'
        ],
        cta: 'Contact Sales',
        popular: false
    }
];

export function Pricing() {
    const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');

    return (
        <section className="py-24 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-10"></div>

            <div className="container mx-auto px-4 relative">
                {/* Section Header */}
                <div className="text-center max-w-3xl mx-auto mb-12">
                    <h2 className="text-4xl sm:text-5xl font-bold text-white mb-4">
                        Simple, transparent pricing
                    </h2>
                    <p className="text-xl text-gray-300">
                        Choose the plan that fits your needs. Upgrade or downgrade anytime.
                    </p>
                </div>

                {/* Billing Toggle */}
                <div className="flex items-center justify-center gap-4 mb-12">
                    <span className={`text-sm font-medium ${billingPeriod === 'monthly' ? 'text-white' : 'text-gray-400'}`}>
                        Monthly
                    </span>
                    <button
                        onClick={() => setBillingPeriod(billingPeriod === 'monthly' ? 'yearly' : 'monthly')}
                        className="relative inline-flex h-8 w-14 items-center rounded-full bg-white/20 transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2"
                    >
                        <span
                            className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${billingPeriod === 'yearly' ? 'translate-x-7' : 'translate-x-1'
                                }`}
                        />
                    </button>
                    <span className={`text-sm font-medium ${billingPeriod === 'yearly' ? 'text-white' : 'text-gray-400'}`}>
                        Yearly
                    </span>
                    {billingPeriod === 'yearly' && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-sm font-medium">
                            <Sparkles className="w-3 h-3" />
                            Save 17%
                        </span>
                    )}
                </div>

                {/* Pricing Cards */}
                <div className="grid lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
                    {plans.map((plan, index) => (
                        <PricingCard
                            key={plan.name}
                            {...plan}
                            billingPeriod={billingPeriod}
                            index={index}
                        />
                    ))}
                </div>

                {/* Enterprise CTA */}
                <div className="mt-16 text-center">
                    <p className="text-gray-300 mb-4">
                        Need a custom plan for your enterprise?
                    </p>
                    <Link
                        href="/contact"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white/10 backdrop-blur-sm border border-white/20 text-white font-medium hover:bg-white/20 transition-colors"
                    >
                        Contact Sales
                    </Link>
                </div>
            </div>
        </section>
    );
}

interface PricingCardProps {
    name: string;
    price: { monthly: number; yearly: number };
    description: string;
    features: string[];
    cta: string;
    popular: boolean;
    billingPeriod: 'monthly' | 'yearly';
    index: number;
}

function PricingCard({
    name,
    price,
    description,
    features,
    cta,
    popular,
    billingPeriod,
    index
}: PricingCardProps) {
    const currentPrice = price[billingPeriod];
    const monthlyPrice = billingPeriod === 'yearly' ? Math.round(currentPrice / 12) : currentPrice;

    return (
        <div
            className={`relative bg-white/5 backdrop-blur-sm rounded-2xl p-8 border-2 transition-all duration-300 hover:scale-105 ${popular
                    ? 'border-purple-500 shadow-xl shadow-purple-500/20'
                    : 'border-white/10 hover:border-white/20'
                }`}
            style={{ animationDelay: `${index * 100}ms` }}
        >
            {/* Popular badge */}
            {popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <div className="inline-flex items-center gap-1 px-4 py-1 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white text-sm font-bold">
                        <Sparkles className="w-3 h-3" />
                        Most Popular
                    </div>
                </div>
            )}

            {/* Plan name and description */}
            <div className="mb-6">
                <h3 className="text-2xl font-bold text-white mb-2">{name}</h3>
                <p className="text-gray-400 text-sm">{description}</p>
            </div>

            {/* Price */}
            <div className="mb-6">
                <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-bold text-white">${monthlyPrice}</span>
                    <span className="text-gray-400">/month</span>
                </div>
                {billingPeriod === 'yearly' && currentPrice > 0 && (
                    <p className="text-sm text-gray-400 mt-1">
                        ${currentPrice} billed annually
                    </p>
                )}
            </div>

            {/* Features */}
            <ul className="space-y-3 mb-8">
                {features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3">
                        <Check className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                        <span className="text-gray-300 text-sm">{feature}</span>
                    </li>
                ))}
            </ul>

            {/* CTA Button */}
            <Link
                href="/register"
                className={`block text-center py-3 px-6 rounded-xl font-semibold transition-all duration-300 ${popular
                        ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:shadow-lg hover:shadow-purple-500/50'
                        : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
                    }`}
            >
                {cta}
            </Link>
        </div>
    );
}
