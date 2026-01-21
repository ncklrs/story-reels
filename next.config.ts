import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Exclude libsodium from bundling - it has ESM issues with Turbopack
  serverExternalPackages: ['libsodium-wrappers', 'libsodium'],
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors. Fix linting issues in development.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Note: This should be false in production
    ignoreBuildErrors: false,
  },
  // Headers configuration
  async headers() {
    const isEmbedded = process.env.SHOPIFY_EMBEDDED === 'true';

    if (isEmbedded) {
      // Shopify embedded app headers - allow iframe embedding
      return [
        {
          source: '/:path*',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors https://*.myshopify.com https://admin.shopify.com",
            },
          ],
        },
      ];
    }

    // Standard headers for standalone mode (required for @ffmpeg/ffmpeg WebAssembly)
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
