'use client';

/**
 * Credit Balance Display Component
 *
 * Shows the user's current credit balance in the app header.
 * Click to open dropdown with breakdown and Buy Credits button.
 */

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';

interface CreditBalance {
  availableCredits: number;
  reservedCredits: number;
  lifetimeCreditsUsed: number;
}

export function CreditBalanceDisplay() {
  const [balance, setBalance] = useState<CreditBalance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch balance on mount
  useEffect(() => {
    fetchBalance();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  async function fetchBalance() {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/credits/balance');
      if (!response.ok) {
        if (response.status === 401) {
          // Not authenticated - don't show error, just don't show balance
          setBalance(null);
          return;
        }
        throw new Error('Failed to fetch balance');
      }

      const data = await response.json();
      setBalance(data);
    } catch (err: any) {
      setError(err.message);
      console.error('[CreditBalanceDisplay] Error fetching balance:', err);
    } finally {
      setLoading(false);
    }
  }

  // Refresh balance (can be called from parent or after purchase)
  const refreshBalance = () => {
    fetchBalance();
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg animate-pulse">
        <div className="w-4 h-4 bg-gray-300 rounded-full"></div>
        <div className="w-16 h-4 bg-gray-300 rounded"></div>
      </div>
    );
  }

  // Don't show if not authenticated or error
  if (!balance || error) {
    return null;
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Balance Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-4 h-4 text-amber-500"
        >
          <path d="M12 7.5a2.25 2.25 0 100 4.5 2.25 2.25 0 000-4.5z" />
          <path
            fillRule="evenodd"
            d="M1.5 4.875C1.5 3.839 2.34 3 3.375 3h17.25c1.035 0 1.875.84 1.875 1.875v9.75c0 1.036-.84 1.875-1.875 1.875H3.375A1.875 1.875 0 011.5 14.625v-9.75zM8.25 9.75a3.75 3.75 0 117.5 0 3.75 3.75 0 01-7.5 0zM18.75 9a.75.75 0 00-.75.75v.008c0 .414.336.75.75.75h.008a.75.75 0 00.75-.75V9.75a.75.75 0 00-.75-.75h-.008zM4.5 9.75A.75.75 0 015.25 9h.008a.75.75 0 01.75.75v.008a.75.75 0 01-.75.75H5.25a.75.75 0 01-.75-.75V9.75z"
            clipRule="evenodd"
          />
        </svg>
        <span className="font-medium text-gray-700">
          {balance.availableCredits.toFixed(1)} credits
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-3 z-50">
          <div className="px-4 pb-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">Credit Balance</h3>
          </div>

          <div className="px-4 py-3 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Available</span>
              <span className="font-medium text-gray-900">
                {balance.availableCredits.toFixed(1)}
              </span>
            </div>
            {balance.reservedCredits > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Reserved (pending)</span>
                <span className="font-medium text-amber-600">
                  {balance.reservedCredits.toFixed(1)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Lifetime used</span>
              <span className="font-medium text-gray-600">
                {balance.lifetimeCreditsUsed.toFixed(1)}
              </span>
            </div>
          </div>

          <div className="px-4 pt-3 border-t border-gray-100">
            <Link
              href="/credits/buy"
              className="block w-full text-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              onClick={() => setIsOpen(false)}
            >
              Buy Credits
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default CreditBalanceDisplay;
