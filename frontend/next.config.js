/** @type {import('next').NextConfig} */
const backendUrl = process.env.BACKEND_URL || 'http://localhost:8000';

const nextConfig = {
    output: 'standalone',
    reactStrictMode: true,
    poweredByHeader: false, // Security: hide X-Powered-By header
    compress: true,
    images: {
        formats: ['image/avif', 'image/webp'],
        remotePatterns: [
            // Placeholder avatars used in dev/demo
            { protocol: 'https', hostname: 'picsum.photos' },
            // Google profile pictures (OAuth avatars)
            { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
            // GitHub profile pictures
            { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
            // Allow the backend to serve user-uploaded avatars
            { protocol: 'http', hostname: 'localhost' },
            { protocol: 'http', hostname: '127.0.0.1' },
        ],
    },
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
