'use client';

/**
 * Shopify App Bridge Hooks
 *
 * Provides hooks for using App Bridge features in embedded Shopify apps:
 * - Navigation (TitleBar, back button, redirects)
 * - Toasts (success, error, info messages)
 * - Fullscreen mode (for timeline editor)
 * - Loading state
 *
 * Reference: https://shopify.dev/docs/api/app-bridge-library/reference
 */

import { useCallback } from 'react';

/**
 * Hook for App Bridge navigation
 *
 * Note: App Bridge 4.x uses a simplified navigation model.
 * Navigation is typically handled via standard Next.js routing or window.location.
 */
export function useShopifyNavigation() {
  /**
   * Navigate back to Shopify admin
   */
  const navigateToAdmin = useCallback(() => {
    // In App Bridge 4.x, navigation back to admin is typically handled
    // by closing the app or using window.top
    if (window.top) {
      window.top.location.href = '/admin';
    }
  }, []);

  /**
   * Navigate to a specific admin path
   * @param path - Admin path (e.g., '/products', '/orders')
   */
  const navigateToAdminPath = useCallback(
    (path: string) => {
      if (window.top) {
        window.top.location.href = `/admin${path}`;
      }
    },
    []
  );

  /**
   * Navigate to a specific section within the app
   * @param path - App path (relative to app root)
   */
  const navigateToAppPath = useCallback(
    (path: string) => {
      // Use Next.js router for internal navigation
      window.location.href = path;
    },
    []
  );

  /**
   * Open external URL in new tab
   * @param url - External URL
   */
  const navigateToExternal = useCallback(
    (url: string) => {
      window.open(url, '_blank', 'noopener,noreferrer');
    },
    []
  );

  return {
    navigateToAdmin,
    navigateToAdminPath,
    navigateToAppPath,
    navigateToExternal,
  };
}

/**
 * Toast notification types
 */
export type ToastMessage = {
  content: string;
  duration?: number; // milliseconds
  isError?: boolean;
};

/**
 * Hook for App Bridge toasts
 *
 * Note: App Bridge 4.x uses a different toast API than previous versions.
 * For embedded apps, we'll use the browser's built-in toast or a custom implementation.
 */
export function useShopifyToast() {
  /**
   * Show a success toast
   */
  const showSuccess = useCallback((message: string) => {
    // For App Bridge 4.x, use native browser notification or custom toast
    // This is a simplified implementation - in production, you'd use Polaris Toast
    console.log('[Toast Success]', message);

    // In a real implementation, you would dispatch a toast event
    // or use Polaris Toast component
  }, []);

  /**
   * Show an error toast
   */
  const showError = useCallback((message: string) => {
    console.error('[Toast Error]', message);

    // In a real implementation, you would dispatch a toast event
    // or use Polaris Toast component
  }, []);

  /**
   * Show an info toast
   */
  const showInfo = useCallback((message: string) => {
    console.log('[Toast Info]', message);

    // In a real implementation, you would dispatch a toast event
    // or use Polaris Toast component
  }, []);

  return {
    showSuccess,
    showError,
    showInfo,
  };
}

/**
 * Hook for fullscreen mode (useful for timeline editor)
 */
export function useFullscreen() {
  /**
   * Enter fullscreen mode
   */
  const enterFullscreen = useCallback(() => {
    const element = document.documentElement;
    if (element.requestFullscreen) {
      element.requestFullscreen();
    }
  }, []);

  /**
   * Exit fullscreen mode
   */
  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
  }, []);

  /**
   * Toggle fullscreen mode
   */
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen]);

  return {
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
    isFullscreen: Boolean(document.fullscreenElement),
  };
}

/**
 * Detect if running in Shopify embedded mode
 */
export function useIsEmbedded(): boolean {
  if (typeof window === 'undefined') return false;

  const params = new URLSearchParams(window.location.search);
  return Boolean(params.get('shop') && params.get('host'));
}
