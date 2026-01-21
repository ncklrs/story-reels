'use client';

/**
 * Embedded Page Component
 *
 * Wrapper for pages in the Shopify embedded app that provides:
 * - Title bar with back button to Shopify admin
 * - Fullscreen mode option for editors
 * - Consistent page layout
 */

import { ReactNode } from 'react';
import { useShopifyNavigation, useFullscreen, useIsEmbedded } from '@/lib/hooks/useShopifyAppBridge';

interface EmbeddedPageProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  fullscreenMode?: boolean;
  backAction?: {
    content: string;
    onAction: () => void;
  };
  primaryAction?: {
    content: string;
    onAction: () => void;
    loading?: boolean;
    disabled?: boolean;
  };
  secondaryActions?: Array<{
    content: string;
    onAction: () => void;
    disabled?: boolean;
  }>;
}

/**
 * Embedded Page Component
 *
 * Usage:
 * ```tsx
 * <EmbeddedPage
 *   title="Video Editor"
 *   fullscreenMode
 *   backAction={{ content: 'Campaigns', onAction: () => router.push('/campaigns') }}
 * >
 *   <YourContent />
 * </EmbeddedPage>
 * ```
 */
export function EmbeddedPage({
  title,
  subtitle,
  children,
  fullscreenMode = false,
  backAction,
  primaryAction,
  secondaryActions,
}: EmbeddedPageProps) {
  const { navigateToAdmin } = useShopifyNavigation();
  const { toggleFullscreen, isFullscreen } = useFullscreen();
  const isEmbedded = useIsEmbedded();

  const defaultBackAction = isEmbedded
    ? {
        content: 'Shopify Admin',
        onAction: navigateToAdmin,
      }
    : undefined;

  const fullscreenAction = fullscreenMode
    ? {
        content: isFullscreen ? 'Exit Fullscreen' : 'Fullscreen',
        onAction: toggleFullscreen,
        disabled: false,
      }
    : undefined;

  const allSecondaryActions = [
    ...(secondaryActions || []),
    ...(fullscreenAction ? [fullscreenAction] : []),
  ];

  const resolvedBackAction = backAction || defaultBackAction;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Page Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {resolvedBackAction && (
              <button
                onClick={resolvedBackAction.onAction}
                className="text-gray-500 hover:text-gray-700 flex items-center gap-1 text-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                {resolvedBackAction.content}
              </button>
            )}
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{title}</h1>
              {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {allSecondaryActions.map((action, index) => (
              <button
                key={index}
                onClick={action.onAction}
                disabled={action.disabled}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {action.content}
              </button>
            ))}
            {primaryAction && (
              <button
                onClick={primaryAction.onAction}
                disabled={primaryAction.disabled || primaryAction.loading}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {primaryAction.loading ? 'Loading...' : primaryAction.content}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Page Content */}
      <main className="p-6">
        {children}
      </main>
    </div>
  );
}

/**
 * Fullscreen Button Component
 *
 * Standalone fullscreen toggle button for custom layouts
 */
export function FullscreenButton() {
  const { toggleFullscreen, isFullscreen } = useFullscreen();

  return (
    <button
      onClick={toggleFullscreen}
      className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
    >
      {isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
    </button>
  );
}

/**
 * Back to Shopify Button Component
 *
 * Standalone back button for custom layouts
 */
export function BackToShopifyButton() {
  const { navigateToAdmin } = useShopifyNavigation();
  const isEmbedded = useIsEmbedded();

  if (!isEmbedded) return null;

  return (
    <button
      onClick={navigateToAdmin}
      className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
    >
      Back to Shopify
    </button>
  );
}
