'use client';

/**
 * Credit Purchase Page
 *
 * Displays available credit packs for purchase with Stripe Checkout.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CREDIT_PACKS } from '@/lib/pricing';

export default function CreditPurchasePage() {
  const router = useRouter();
  const [purchasing, setPurchasing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handlePurchase(packId: number) {
    try {
      setPurchasing(packId);
      setError(null);

      const response = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creditPackId: packId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session');
      }

      // Redirect to Stripe Checkout
      window.location.href = data.url;
    } catch (err: any) {
      setError(err.message);
      setPurchasing(null);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-gray-900">Buy Credits</h1>
          <p className="mt-3 text-lg text-gray-600">
            Purchase credits to generate videos. Larger packs include bulk discounts.
          </p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-center">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CREDIT_PACKS.map((pack) => (
            <div
              key={pack.id}
              className={`
                relative bg-white rounded-xl shadow-sm border-2 overflow-hidden transition-all
                ${pack.discount > 0 ? 'border-blue-500' : 'border-gray-200'}
                hover:shadow-md
              `}
            >
              {/* Discount Badge */}
              {pack.discount > 0 && (
                <div className="absolute top-4 right-4">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                    {(pack.discount * 100).toFixed(0)}% off
                  </span>
                </div>
              )}

              <div className="p-6">
                {/* Credits */}
                <div className="text-center mb-4">
                  <span className="text-4xl font-bold text-gray-900">{pack.credits}</span>
                  <span className="text-lg text-gray-500 ml-1">credits</span>
                </div>

                {/* Price */}
                <div className="text-center mb-6">
                  <span className="text-2xl font-semibold text-gray-900">
                    ${pack.priceUSD}
                  </span>
                  {pack.discount > 0 && (
                    <span className="ml-2 text-sm text-gray-400 line-through">
                      ${(pack.credits * 1.5).toFixed(0)}
                    </span>
                  )}
                  <p className="mt-1 text-sm text-gray-500">
                    ${pack.pricePerCredit.toFixed(2)} per credit
                  </p>
                </div>

                {/* Buy Button */}
                <button
                  onClick={() => handlePurchase(pack.id)}
                  disabled={purchasing !== null}
                  className={`
                    w-full py-3 px-4 rounded-lg font-medium transition-colors
                    ${purchasing === pack.id
                      ? 'bg-gray-200 text-gray-500 cursor-wait'
                      : pack.discount > 0
                        ? 'bg-blue-600 text-white hover:bg-blue-700'
                        : 'bg-gray-900 text-white hover:bg-gray-800'
                    }
                    disabled:opacity-50 disabled:cursor-not-allowed
                  `}
                >
                  {purchasing === pack.id ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      Processing...
                    </span>
                  ) : (
                    'Buy Now'
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Info Section */}
        <div className="mt-12 text-center text-sm text-gray-500">
          <p>
            Credits never expire. Secure payment powered by Stripe.
          </p>
          <p className="mt-2">
            <a href="/credits/transactions" className="text-blue-600 hover:underline">
              View transaction history
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
