'use client';

/**
 * Usage Dashboard Component
 *
 * Displays current billing usage statistics:
 * - Total renders (all time)
 * - Current month renders
 * - Current month cost
 * - Monthly cap and progress
 * - Upgrade prompts when approaching limits
 */

import { useEffect, useState } from 'react';

interface UsageStats {
  totalRenders: number;
  currentMonthRenders: number;
  currentMonthCost: number;
  cappedAmount?: number;
  isApproachingLimit: boolean;
  isAtLimit: boolean;
}

export function UsageDashboard() {
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await fetch('/api/billing/usage');

        if (response.status === 404) {
          // No billing set up yet
          setStats(null);
          setLoading(false);
          return;
        }

        if (!response.ok) {
          throw new Error('Failed to fetch usage stats');
        }

        const data = await response.json();
        setStats(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    }

    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="border rounded-lg p-6 bg-white shadow-sm">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-3/4"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="border rounded-lg p-6 bg-red-50 border-red-200">
        <p className="text-red-700">Error loading usage stats: {error}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="border rounded-lg p-6 bg-blue-50 border-blue-200">
        <h3 className="font-semibold text-lg mb-2 text-blue-900">Set up Billing</h3>
        <p className="text-blue-700 mb-4">
          Enable usage-based billing to track your video render costs.
        </p>
        <button
          onClick={async () => {
            const response = await fetch('/api/billing/subscribe', {
              method: 'POST',
            });
            const data = await response.json();
            if (data.confirmationUrl) {
              window.location.href = data.confirmationUrl;
            }
          }}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Enable Billing
        </button>
      </div>
    );
  }

  const usagePercentage = stats.cappedAmount
    ? (stats.currentMonthCost / stats.cappedAmount) * 100
    : 0;

  return (
    <div className="border rounded-lg p-6 bg-white shadow-sm">
      <h3 className="font-semibold text-lg mb-4">Usage Dashboard</h3>

      {/* Alert banners */}
      {stats.isAtLimit && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded">
          <p className="text-red-700 font-semibold">Monthly Limit Reached</p>
          <p className="text-red-600 text-sm">
            You&apos;ve reached your monthly cap of ${stats.cappedAmount?.toFixed(2)}.
            Video rendering is paused until next month or you can upgrade your plan.
          </p>
        </div>
      )}

      {stats.isApproachingLimit && !stats.isAtLimit && (
        <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-yellow-700 font-semibold">Approaching Limit</p>
          <p className="text-yellow-600 text-sm">
            You&apos;re at {usagePercentage.toFixed(0)}% of your monthly cap.
            Consider upgrading your plan to avoid interruptions.
          </p>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div>
          <p className="text-sm text-gray-600">Total Renders</p>
          <p className="text-2xl font-bold">{stats.totalRenders}</p>
        </div>
        <div>
          <p className="text-sm text-gray-600">This Month</p>
          <p className="text-2xl font-bold">{stats.currentMonthRenders}</p>
        </div>
        <div>
          <p className="text-sm text-gray-600">Current Cost</p>
          <p className="text-2xl font-bold">
            ${stats.currentMonthCost.toFixed(2)}
            {stats.cappedAmount && (
              <span className="text-sm text-gray-500 font-normal">
                {' '}/ ${stats.cappedAmount.toFixed(2)}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      {stats.cappedAmount && (
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Monthly Usage</span>
            <span>{usagePercentage.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full ${
                stats.isAtLimit
                  ? 'bg-red-600'
                  : stats.isApproachingLimit
                  ? 'bg-yellow-500'
                  : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(usagePercentage, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Upgrade prompt */}
      {stats.isApproachingLimit && (
        <div className="mt-4 pt-4 border-t">
          <button className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
            Upgrade Plan
          </button>
        </div>
      )}
    </div>
  );
}
