/**
 * Billing Service
 *
 * Handles usage-based billing for video renders.
 * Integrates with Shopify Billing API for usage charges.
 */

import { prisma } from '@/lib/db';
import { ShopifyClient } from '@/lib/integrations/shopify';
import { decryptApiKey } from '@/lib/encryption';

export interface UsageStats {
  totalRenders: number;
  currentMonthRenders: number;
  currentMonthCost: number;
  cappedAmount?: number;
  isApproachingLimit: boolean; // Within 80% of cap
  isAtLimit: boolean; // At or exceeding cap
}

/**
 * Default pricing configuration
 */
export const DEFAULT_PRICING = {
  PRICE_PER_RENDER: 0.50, // $0.50 per render
  MONTHLY_CAP: 100.00, // $100 monthly cap
  WARNING_THRESHOLD: 0.80, // Warn at 80% of cap
};

/**
 * Record a usage charge for a rendered video
 */
export async function recordUsageCharge(
  userId: string,
  videoJobId: string,
  amount: number = DEFAULT_PRICING.PRICE_PER_RENDER
): Promise<void> {
  try {
    // Get user's Shopify store
    const store = await prisma.shopifyStore.findFirst({
      where: {
        userId,
        isActive: true,
      },
    });

    if (!store) {
      console.warn(`[Billing] No active Shopify store for user ${userId}`);
      return;
    }

    // Decrypt access token
    const accessToken = await decryptApiKey(store.accessToken);

    // Create Shopify client
    const shopify = new ShopifyClient(store.shopDomain, accessToken);

    // Get active subscription
    const subscription = await shopify.getActiveSubscription();

    if (!subscription) {
      console.warn(`[Billing] No active subscription for user ${userId}`);
      return;
    }

    // Check if approaching or at limit
    if (subscription.cappedAmount) {
      const currentUsage = subscription.currentUsage;
      const cappedAmount = subscription.cappedAmount;

      if (currentUsage >= cappedAmount) {
        console.warn(`[Billing] User ${userId} has reached monthly cap ($${cappedAmount})`);
        // Don't record charge if at cap
        return;
      }

      if (currentUsage + amount > cappedAmount) {
        // Adjust amount to not exceed cap
        amount = cappedAmount - currentUsage;
        console.warn(`[Billing] Adjusted charge to $${amount} to stay within cap`);
      }
    }

    // Record usage charge
    const lineItemId = subscription.id.replace('AppSubscription', 'AppSubscriptionLineItem');
    await shopify.createUsageCharge(
      lineItemId,
      amount,
      `Video render - Job ${videoJobId}`
    );

    console.log(`[Billing] Recorded usage charge of $${amount} for user ${userId}`);
  } catch (error) {
    console.error('[Billing] Failed to record usage charge:', error);
    // Don't throw error - billing failures shouldn't block video rendering
  }
}

/**
 * Get usage statistics for a user
 */
export async function getUsageStats(userId: string): Promise<UsageStats | null> {
  try {
    // Get user's Shopify store
    const store = await prisma.shopifyStore.findFirst({
      where: {
        userId,
        isActive: true,
      },
    });

    if (!store) {
      return null;
    }

    // Decrypt access token
    const accessToken = await decryptApiKey(store.accessToken);

    // Create Shopify client
    const shopify = new ShopifyClient(store.shopDomain, accessToken);

    // Get active subscription
    const subscription = await shopify.getActiveSubscription();

    if (!subscription) {
      return null;
    }

    // Get total renders from VideoJob table
    const totalRenders = await prisma.videoJob.count({
      where: {
        userId,
        status: 'completed',
      },
    });

    // Get current month renders
    const currentMonth = new Date();
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);

    const currentMonthRenders = await prisma.videoJob.count({
      where: {
        userId,
        status: 'completed',
        completedAt: {
          gte: currentMonth,
        },
      },
    });

    const currentMonthCost = subscription.currentUsage;
    const cappedAmount = subscription.cappedAmount;

    // Calculate limits
    let isApproachingLimit = false;
    let isAtLimit = false;

    if (cappedAmount) {
      const usagePercentage = currentMonthCost / cappedAmount;
      isApproachingLimit = usagePercentage >= DEFAULT_PRICING.WARNING_THRESHOLD;
      isAtLimit = currentMonthCost >= cappedAmount;
    }

    return {
      totalRenders,
      currentMonthRenders,
      currentMonthCost,
      cappedAmount,
      isApproachingLimit,
      isAtLimit,
    };
  } catch (error) {
    console.error('[Billing] Failed to get usage stats:', error);
    return null;
  }
}

/**
 * Check if user can render more videos (not at limit)
 */
export async function canRenderVideo(userId: string): Promise<boolean> {
  const stats = await getUsageStats(userId);

  if (!stats) {
    // No billing info = allow render (merchant hasn't set up billing)
    return true;
  }

  return !stats.isAtLimit;
}

/**
 * Create a usage subscription for a merchant
 */
export async function createSubscription(
  userId: string,
  planName: string = 'Video Renders',
  pricePerRender: number = DEFAULT_PRICING.PRICE_PER_RENDER,
  cappedAmount: number = DEFAULT_PRICING.MONTHLY_CAP
): Promise<{ confirmationUrl: string }> {
  // Get user's Shopify store
  const store = await prisma.shopifyStore.findFirst({
    where: {
      userId,
      isActive: true,
    },
  });

  if (!store) {
    throw new Error('No active Shopify store found');
  }

  // Decrypt access token
  const accessToken = await decryptApiKey(store.accessToken);

  // Create Shopify client
  const shopify = new ShopifyClient(store.shopDomain, accessToken);

  // Create usage subscription
  const result = await shopify.createUsageSubscription(
    planName,
    pricePerRender,
    cappedAmount
  );

  return {
    confirmationUrl: result.confirmationUrl,
  };
}
