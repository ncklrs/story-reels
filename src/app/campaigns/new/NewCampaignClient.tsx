'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CampaignBuilder } from '@/src/app/components/CampaignBuilder';
import { ShopifyProduct } from '@/lib/types';

export function NewCampaignClient() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const productId = searchParams.get('productId');
  const storeId = searchParams.get('storeId');

  const [product, setProduct] = useState<ShopifyProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProduct() {
      if (status === 'loading') return;

      if (status === 'unauthenticated') {
        router.push('/');
        return;
      }

      if (!productId) {
        setError('Product ID is required');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/shopify/products/${productId}`);

        if (!response.ok) {
          throw new Error('Failed to fetch product');
        }

        const data = await response.json();
        setProduct(data.product);
      } catch (err: any) {
        console.error('Failed to fetch product:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchProduct();
  }, [status, productId, router]);

  const handleSaveCampaign = async (campaignData: {
    name: string;
    scenes: any[];
    templateId?: string;
  }) => {
    if (!productId || !storeId) {
      throw new Error('Missing productId or storeId');
    }

    const response = await fetch('/api/campaigns', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: campaignData.name,
        productId,
        storeId,
        templateId: campaignData.templateId,
        scenes: campaignData.scenes,
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || 'Failed to create campaign');
    }

    const campaign = await response.json();
    router.push(`/campaigns/${campaign.id}`);
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
            <p className="text-gray-600 dark:text-gray-400">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12">
            <p className="text-red-600 dark:text-red-400 mb-4">{error || 'Product not found'}</p>
            <button
              onClick={() => router.back()}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Go back
            </button>
          </div>
        </div>
      </div>
    );
  }

  const primaryImage =
    product.images && product.images.length > 0 ? product.images[0].src : '/placeholder.png';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200 mb-4 inline-flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>

          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Create Video Campaign
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Create a multi-scene video campaign for your product
          </p>
        </div>

        {/* Product Info */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 mb-6 flex items-center gap-4">
          <img
            src={primaryImage}
            alt={product.title}
            className="w-16 h-16 object-cover rounded"
          />
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">{product.title}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {product.currency} {Number(product.price).toFixed(2)}
            </p>
          </div>
        </div>

        {/* Campaign Builder */}
        {productId && storeId && (
          <CampaignBuilder
            productId={productId}
            storeId={storeId}
            onSave={handleSaveCampaign}
          />
        )}
      </div>
    </div>
  );
}
