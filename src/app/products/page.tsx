'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ShopifyProduct } from '@/lib/types';
import { ProductGrid } from '@/src/app/components/ProductGrid';

export default function ProductsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [storeId, setStoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchStore() {
      if (status === 'loading') return;

      if (status === 'unauthenticated') {
        router.push('/');
        return;
      }

      try {
        const response = await fetch('/api/shopify/stores');

        if (!response.ok) {
          if (response.status === 404) {
            setError('No Shopify store connected. Please connect your store first.');
            return;
          }
          throw new Error('Failed to fetch store');
        }

        const data = await response.json();
        setStoreId(data.id);
      } catch (err: any) {
        console.error('Failed to fetch store:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchStore();
  }, [status, router]);

  const handleGenerateVideo = (product: ShopifyProduct) => {
    // Navigate to product detail page for video generation (US-010)
    router.push(`/products/${product.id}`);
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-2 animate-pulse" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-64 animate-pulse" />
          </div>
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
            <p className="text-gray-600 dark:text-gray-400">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Products</h1>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
              Browse and generate videos from your Shopify products
            </p>
          </div>

          <div className="text-center py-12 px-4">
            <div className="mx-auto w-16 h-16 text-yellow-400 dark:text-yellow-500 mb-4 flex items-center justify-center">
              <svg
                className="w-16 h-16"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              Shopify Store Not Connected
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">{error}</p>
            <button
              onClick={() => router.push('/settings')}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Connect Shopify Store
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Products</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Browse and generate videos from your Shopify products
          </p>
        </div>

        {storeId && (
          <ProductGrid storeId={storeId} onGenerateVideo={handleGenerateVideo} />
        )}
      </div>
    </div>
  );
}
