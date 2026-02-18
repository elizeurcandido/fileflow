import Link from 'next/link';
import { FileText, Code, Zap, Book, Terminal } from 'lucide-react';

export default function DocsPage() {
    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
            {/* Header */}
            <header className="border-b bg-white/80 backdrop-blur-sm">
                <div className="container mx-auto px-4 py-4 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2">
                        <FileText className="w-8 h-8 text-primary-600" />
                        <h1 className="text-2xl font-bold text-gray-900">FileFlow</h1>
                    </Link>
                    <nav className="flex gap-6 items-center">
                        <Link href="/" className="text-gray-600 hover:text-gray-900">
                            Home
                        </Link>
                        <Link href="/studio" className="text-gray-600 hover:text-gray-900">
                            Studio
                        </Link>
                        <Link href="/api-hub" className="text-gray-600 hover:text-gray-900">
                            API Hub
                        </Link>
                        <Link
                            href="/register"
                            className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition"
                        >
                            Get Started
                        </Link>
                    </nav>
                </div>
            </header>

            {/* Hero */}
            <section className="container mx-auto px-4 py-16">
                <div className="max-w-4xl mx-auto">
                    <h2 className="text-4xl font-bold text-gray-900 mb-4">
                        Documentation
                    </h2>
                    <p className="text-xl text-gray-600 mb-8">
                        Learn how to use FileFlow to automate your PDF workflows
                    </p>
                </div>
            </section>

            {/* Quick Start */}
            <section className="container mx-auto px-4 py-8">
                <div className="max-w-4xl mx-auto">
                    <div className="grid md:grid-cols-2 gap-6 mb-12">
                        <DocCard
                            icon={<Zap className="w-8 h-8" />}
                            title="Quick Start"
                            description="Get started with FileFlow in minutes"
                            href="/studio"
                        />
                        <DocCard
                            icon={<Code className="w-8 h-8" />}
                            title="API Reference"
                            description="Complete API documentation"
                            href="/api-hub"
                        />
                        <DocCard
                            icon={<Book className="w-8 h-8" />}
                            title="Guides"
                            description="Step-by-step tutorials"
                            href="#guides"
                        />
                        <DocCard
                            icon={<Terminal className="w-8 h-8" />}
                            title="CLI Tools"
                            description="Command line interface"
                            href="#cli"
                        />
                    </div>

                    {/* Getting Started */}
                    <div className="bg-white rounded-xl shadow-sm border p-8 mb-8">
                        <h3 className="text-2xl font-bold text-gray-900 mb-4">
                            Getting Started
                        </h3>
                        <div className="space-y-4 text-gray-700">
                            <div>
                                <h4 className="text-lg font-semibold mb-2">1. Try the Studio</h4>
                                <p className="mb-2">
                                    The easiest way to get started is using our visual PDF editor:
                                </p>
                                <Link
                                    href="/studio"
                                    className="inline-block bg-primary-600 text-white px-6 py-2 rounded-lg hover:bg-primary-700 transition"
                                >
                                    Open Studio →
                                </Link>
                            </div>

                            <div>
                                <h4 className="text-lg font-semibold mb-2">2. Use the API</h4>
                                <p className="mb-2">
                                    Integrate FileFlow into your applications:
                                </p>
                                <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
                                    <pre className="text-sm">
                                        {`curl -X POST https://api.fileflow.com/v1/files \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -F "file=@document.pdf" \\
  -F "operations[0][type]=merge" \\
  -F "operations[0][files][]=file2.pdf"`}
                                    </pre>
                                </div>
                            </div>

                            <div>
                                <h4 className="text-lg font-semibold mb-2">3. Explore Features</h4>
                                <ul className="list-disc list-inside space-y-2 ml-4">
                                    <li>Merge multiple PDFs into one</li>
                                    <li>Split PDFs by page ranges</li>
                                    <li>Rotate, reorder, and delete pages</li>
                                    <li>Extract text with OCR</li>
                                    <li>Convert to/from images</li>
                                    <li>Add watermarks and annotations</li>
                                </ul>
                            </div>
                        </div>
                    </div>

                    {/* API Endpoints */}
                    <div className="bg-white rounded-xl shadow-sm border p-8 mb-8">
                        <h3 className="text-2xl font-bold text-gray-900 mb-4">
                            API Endpoints
                        </h3>
                        <div className="space-y-3">
                            <EndpointItem
                                method="POST"
                                path="/v1/files/upload"
                                description="Upload a file"
                            />
                            <EndpointItem
                                method="POST"
                                path="/v1/jobs"
                                description="Create a processing job"
                            />
                            <EndpointItem
                                method="GET"
                                path="/v1/jobs/:id"
                                description="Get job status"
                            />
                            <EndpointItem
                                method="GET"
                                path="/v1/files/:id/download"
                                description="Download processed file"
                            />
                        </div>
                        <Link
                            href="/api-hub"
                            className="inline-block mt-6 text-primary-600 hover:underline font-medium"
                        >
                            View full API documentation →
                        </Link>
                    </div>

                    {/* Support */}
                    <div className="bg-gradient-to-r from-primary-600 to-purple-600 rounded-xl shadow-lg p-8 text-white text-center">
                        <h3 className="text-2xl font-bold mb-2">Need Help?</h3>
                        <p className="mb-6 opacity-90">
                            Our support team is here to help you succeed
                        </p>
                        <div className="flex gap-4 justify-center">
                            <a
                                href="mailto:support@fileflow.com"
                                className="bg-white text-primary-600 px-6 py-2 rounded-lg hover:bg-gray-100 transition font-medium"
                            >
                                Contact Support
                            </a>
                            <Link
                                href="/api-hub"
                                className="border-2 border-white text-white px-6 py-2 rounded-lg hover:bg-white/10 transition font-medium"
                            >
                                API Examples
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="border-t mt-20 py-8 bg-gray-50">
                <div className="container mx-auto px-4 text-center text-gray-600">
                    <p>&copy; 2024 FileFlow. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}

function DocCard({
    icon,
    title,
    description,
    href,
}: {
    icon: React.ReactNode;
    title: string;
    description: string;
    href: string;
}) {
    return (
        <Link
            href={href}
            className="bg-white p-6 rounded-xl shadow-sm border hover:shadow-md transition block"
        >
            <div className="text-primary-600 mb-4">{icon}</div>
            <h4 className="text-xl font-semibold mb-2">{title}</h4>
            <p className="text-gray-600">{description}</p>
        </Link>
    );
}

function EndpointItem({
    method,
    path,
    description,
}: {
    method: string;
    path: string;
    description: string;
}) {
    const methodColors: Record<string, string> = {
        GET: 'bg-green-100 text-green-700',
        POST: 'bg-blue-100 text-blue-700',
        PUT: 'bg-yellow-100 text-yellow-700',
        DELETE: 'bg-red-100 text-red-700',
    };

    return (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
            <span
                className={`px-3 py-1 rounded font-mono text-sm font-semibold ${methodColors[method]}`}
            >
                {method}
            </span>
            <code className="text-gray-800 font-mono flex-1">{path}</code>
            <span className="text-gray-600 text-sm">{description}</span>
        </div>
    );
}
