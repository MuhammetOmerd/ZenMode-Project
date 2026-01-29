/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'standalone',
    reactStrictMode: false, // Strict mode causes double renders in development
    poweredByHeader: false, // Security: hide X-Powered-By header
    async rewrites() {
        return [
            {
                source: '/api/:path*',
                destination: 'http://backend:8000/api/:path*',
            },
        ]
    },
}

module.exports = nextConfig
