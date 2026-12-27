const isDev = process.env.NODE_ENV !== 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'images.unsplash.com',
            },
            // Local image hosts are for development only.
            ...(isDev ? [{ protocol: 'http', hostname: 'localhost' }] : []),
        ],
    },
};

module.exports = nextConfig;
