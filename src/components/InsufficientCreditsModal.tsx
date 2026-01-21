'use client';

/**
 * Insufficient Credits Modal
 *
 * Shown when user attempts to generate video without enough credits.
 * Displays required/available/shortfall and offers options to buy or use API key.
 */

import { Fragment } from 'react';
import Link from 'next/link';

interface InsufficientCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  required: number;
  available: number;
  shortfall: number;
  hasApiKey?: boolean;
  onUseApiKey?: () => void;
}

export function InsufficientCreditsModal({
  isOpen,
  onClose,
  required,
  available,
  shortfall,
  hasApiKey = false,
  onUseApiKey,
}: InsufficientCreditsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative bg-white rounded-xl shadow-xl max-w-md w-full p-6 transform transition-all">
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Icon */}
          <div className="mx-auto w-12 h-12 flex items-center justify-center bg-amber-100 rounded-full mb-4">
            <svg
              className="w-6 h-6 text-amber-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>

          {/* Title */}
          <h3 className="text-xl font-semibold text-gray-900 text-center mb-2">
            Insufficient Credits
          </h3>

          {/* Description */}
          <p className="text-gray-600 text-center mb-6">
            You need more credits to generate this video.
          </p>

          {/* Credit breakdown */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Required credits</span>
              <span className="font-medium text-gray-900">{required}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Your balance</span>
              <span className="font-medium text-gray-900">{available.toFixed(1)}</span>
            </div>
            <div className="border-t border-gray-200 my-2"></div>
            <div className="flex justify-between text-sm">
              <span className="text-amber-600 font-medium">Shortfall</span>
              <span className="font-semibold text-amber-600">{shortfall.toFixed(1)} credits</span>
            </div>
          </div>

          {/* Actions */}
          <div className="space-y-3">
            <Link
              href="/credits/buy"
              className="block w-full py-3 px-4 bg-blue-600 text-white font-medium text-center rounded-lg hover:bg-blue-700 transition-colors"
            >
              Buy Credits
            </Link>

            {hasApiKey && onUseApiKey && (
              <button
                onClick={onUseApiKey}
                className="block w-full py-3 px-4 bg-gray-100 text-gray-700 font-medium text-center rounded-lg hover:bg-gray-200 transition-colors"
              >
                Use API Key Instead
              </button>
            )}

            <button
              onClick={onClose}
              className="block w-full py-2 px-4 text-gray-500 font-medium text-center hover:text-gray-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default InsufficientCreditsModal;
