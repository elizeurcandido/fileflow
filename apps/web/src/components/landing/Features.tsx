import {
    Zap,
    Shield,
    Boxes,
    Cpu,
    LineChart,
    Cloud,
    Lock,
    Layers
} from 'lucide-react';

const features = [
    {
        icon: Zap,
        title: 'Lightning Fast',
        description: 'Process thousands of files concurrently with our distributed worker architecture. Average processing time under 30 seconds.',
        gradient: 'from-yellow-400 to-orange-500'
    },
    {
        icon: Shield,
        title: 'Enterprise Security',
        description: 'Bank-level encryption, SOC 2 compliance, and GDPR ready. Your data is safe with us.',
        gradient: 'from-green-400 to-emerald-600'
    },
    {
        icon: Boxes,
        title: '10+ Operations',
        description: 'Merge, split, compress, convert, OCR, watermark, and more. Everything you need in one platform.',
        gradient: 'from-blue-400 to-cyan-500'
    },
    {
        icon: Cpu,
        title: 'Smart Processing',
        description: 'AI-powered optimization automatically selects the best compression and conversion settings.',
        gradient: 'from-purple-400 to-pink-500'
    },
    {
        icon: LineChart,
        title: 'Real-time Analytics',
        description: 'Track usage, monitor jobs, and get insights with beautiful dashboards and detailed reports.',
        gradient: 'from-indigo-400 to-blue-600'
    },
    {
        icon: Cloud,
        title: 'Cloud Storage',
        description: 'S3-compatible storage with automatic backups. Access your files from anywhere, anytime.',
        gradient: 'from-sky-400 to-blue-500'
    },
    {
        icon: Lock,
        title: 'API First',
        description: 'Comprehensive RESTful API with webhooks, rate limiting, and detailed documentation.',
        gradient: 'from-red-400 to-rose-500'
    },
    {
        icon: Layers,
        title: 'Team Collaboration',
        description: 'Invite members, manage permissions, and collaborate seamlessly across your organization.',
        gradient: 'from-teal-400 to-cyan-600'
    }
];

export function Features() {
    return (
        <section className="py-24 bg-gradient-to-b from-white to-gray-50">
            <div className="container mx-auto px-4">
                {/* Section Header */}
                <div className="text-center max-w-3xl mx-auto mb-16">
                    <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
                        Everything you need to automate
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600"> document workflows</span>
                    </h2>
                    <p className="text-xl text-gray-600">
                        Powerful features designed for modern teams. No complexity, just results.
                    </p>
                </div>

                {/* Features Grid */}
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {features.map((feature, index) => (
                        <FeatureCard key={index} {...feature} index={index} />
                    ))}
                </div>
            </div>
        </section>
    );
}

interface FeatureCardProps {
    icon: React.ElementType;
    title: string;
    description: string;
    gradient: string;
    index: number;
}

function FeatureCard({ icon: Icon, title, description, gradient, index }: FeatureCardProps) {
    return (
        <div
            className={`group relative bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 hover:border-gray-200 hover:-translate-y-1 stagger-delay-${index}`}
        >
            {/* Gradient background on hover */}
            <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-0 group-hover:opacity-5 rounded-2xl transition-opacity duration-300`}></div>

            {/* Icon */}
            <div className={`relative inline-flex p-3 rounded-xl bg-gradient-to-br ${gradient} mb-4`}>
                <Icon className="w-6 h-6 text-white" />
            </div>

            {/* Content */}
            <h3 className="relative text-xl font-bold text-gray-900 mb-2">{title}</h3>
            <p className="relative text-gray-600 leading-relaxed">{description}</p>
        </div>
    );
}
