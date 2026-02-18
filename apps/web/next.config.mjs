/** @type {import('next').NextConfig} */
const nextConfig = {
    transpilePackages: ['@fileflow/types', '@fileflow/config'],
    experimental: {
        webpackBuildWorker: false,
        workerThreads: false,
    },
    eslint: {
        ignoreDuringBuilds: true,
    },
    typescript: {
        ignoreBuildErrors: true,
    },
    env: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api',
    },
};

export default nextConfig;
