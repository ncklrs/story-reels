'use client';

import { ShopifyProduct } from '@/lib/types';
import Image from 'next/image';

interface ProductCardProps {
  product: ShopifyProduct;
  onGenerateVideo: (product: ShopifyProduct) => void;
}

export function ProductCard({ product, onGenerateVideo }: ProductCardProps) {
  const primaryImage = product.images?.[0];
  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: product.currency,
  }).format(product.price);

  const statusColors = {
    active: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    draft: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    archived: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-md transition-shadow">
      <div className="aspect-square relative bg-gray-100 dark:bg-gray-700">
        {primaryImage ? (
          <Image
            src={primaryImage.src}
            alt={primaryImage.alt || product.title}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-gray-500">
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
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
        )}
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white line-clamp-2 flex-1">
            {product.title}
          </h3>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
              statusColors[product.status]
            }`}
          >
            {product.status}
          </span>
        </div>

        <div className="mb-3">
          <p className="text-lg font-semibold text-gray-900 dark:text-white">
            {formattedPrice}
          </p>
          {product.vendor && (
            <p className="text-xs text-gray-500 dark:text-gray-400">{product.vendor}</p>
          )}
        </div>

        <button
          onClick={() => onGenerateVideo(product)}
          className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
          aria-label={`Generate video for ${product.title}`}
        >
          <svg
            className="w-4 h-4 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
          Generate Video
        </button>
      </div>
    </div>
  );
}

/**
 * Product card skeleton for loading state
 */
export function ProductCardSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="aspect-square bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 animate-pulse" />
          <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-16 animate-pulse" />
        </div>
        <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-1 animate-pulse" />
        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/4 mb-3 animate-pulse" />
        <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded w-full animate-pulse" />
      </div>
    </div>
  );
}
