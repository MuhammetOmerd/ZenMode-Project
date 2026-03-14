/** @type {import('next').NextConfig} */
const backendUrl = process.env.BACKEND_URL || 'http://localhost:8000';

const nextConfig = {
    output: 'standalone',
    reactStrictMode: false, // Strict mode causes double renders in development
    poweredByHeader: false, // Security: hide X-Powered-By header
    async rewrites() {
        return [
            {
                source: '/api/:path*',
                destination: `${backendUrl}/api/:path*`,
            },
        ]
    },
}

module.exports = nextConfig
