import Link from 'next/link';
import { FileText } from 'lucide-react';
import { Hero } from '@/components/landing/Hero';
import { Features } from '@/components/landing/Features';
import { Pricing } from '@/components/landing/Pricing';
import { CTASection } from '@/components/landing/CTASection';
import { Footer } from '@/components/layout/Footer';

export default function HomePage() {
    return (
        <div className="min-h-screen">
            {/* Navigation */}
            <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-gray-200">
                <div className="container mx-auto px-4">
                    <div className="flex items-center justify-between h-16">
                        {/* Logo */}
                        <Link href="/" className="flex items-center gap-2 group">
                            <div className="p-2 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 group-hover:shadow-lg group-hover:shadow-purple-500/50 transition-all">
                                <FileText className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold text-gray-900">FileFlow</span>
                        </Link>

                        {/* Navigation Links */}
                        <div className="hidden md:flex items-center gap-8">
                            <Link href="#features" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                                Features
                            </Link>
                            <Link href="#pricing" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                                Pricing
                            </Link>
                            <Link href="/docs" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                                Docs
                            </Link>
                            <Link href="/api" className="text-gray-600 hover:text-gray-900 font-medium transition-colors">
                                API
                            </Link>
                        </div>

                        {/* Auth Buttons */}
                        <div className="flex items-center gap-3">
                            <Link
                                href="/login"
                                className="px-4 py-2 text-gray-700 hover:text-gray-900 font-medium transition-colors"
                            >
                                Login
                            </Link>
                            <Link
                                href="/register"
                                className="px-6 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold hover:shadow-lg hover:shadow-purple-500/50 transition-all duration-300"
                            >
                                Sign Up Free
                            </Link>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Add padding to account for fixed navbar */}
            <div className="pt-16">
                {/* Hero Section */}
                <Hero />

                {/* Features Section */}
                <div id="features">
                    <Features />
                </div>

                {/* Pricing Section */}
                <div id="pricing">
                    <Pricing />
                </div>

                {/* CTA Section */}
                <CTASection />

                {/* Footer */}
                <Footer />
            </div>
        </div>
    );
}
