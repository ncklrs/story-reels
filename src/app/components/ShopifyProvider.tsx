'use client';

/**
 * Shopify Provider Component
 *
 * Provides context for Shopify embedded app functionality.
 *
 * App Bridge 4.x is initialized automatically when the app loads in Shopify admin iframe.
 * No provider component is needed - just use the useAppBridge() hook where needed.
 *
 * This is now a simple pass-through component that can be extended later if needed.
 */

import { ReactNode } from 'react';

interface ShopifyProviderProps {
  children: ReactNode;
}

/**
 * Shopify Provider Component
 *
 * Usage:
 * ```tsx
 * <ShopifyProvider>
 *   <YourApp />
 * </ShopifyProvider>
 * ```
 */
export function ShopifyProvider({ children }: ShopifyProviderProps) {
  return <>{children}</>;
}
