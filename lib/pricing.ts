/**
 * Centralized Pricing Configuration
 *
 * All video provider pricing with 2x markup for platform margin.
 * Credit multipliers determine how many credits per minute of video.
 */

export type PricingProvider = 'ltx' | 'veo' | 'sora' | 'sora-pro';

export interface ProviderPricing {
  /** Actual cost we pay per second */
  costPerSecond: number;
  /** Cost charged to user per second (2x markup) */
  userCostPerSecond: number;
  /** Credits consumed per minute of video */
  creditMultiplier: number;
  /** Display name for UI */
  displayName: string;
  /** Quality tier for UI */
  qualityTier: 'standard' | 'high' | 'premium' | 'ultra';
}

/**
 * Provider pricing configuration with 2x markup
 *
 * LTX/Veo: Standard rate (1 credit/min) - cheaper providers
 * Sora: Premium multiplier (5x/10x credits) - expensive but high quality
 */
export const PROVIDER_PRICING: Record<PricingProvider, ProviderPricing> = {
  ltx: {
    costPerSecond: 0.019,
    userCostPerSecond: 0.038,
    creditMultiplier: 1,
    displayName: 'LTX Video',
    qualityTier: 'standard',
  },
  veo: {
    costPerSecond: 0.015,
    userCostPerSecond: 0.03,
    creditMultiplier: 1,
    displayName: 'Google Veo',
    qualityTier: 'high',
  },
  sora: {
    costPerSecond: 0.1,
    userCostPerSecond: 0.2,
    creditMultiplier: 5,
    displayName: 'OpenAI Sora',
    qualityTier: 'premium',
  },
  'sora-pro': {
    costPerSecond: 0.2,
    userCostPerSecond: 0.4,
    creditMultiplier: 10,
    displayName: 'OpenAI Sora Pro',
    qualityTier: 'ultra',
  },
};

/**
 * Calculate the credit cost for a video generation
 *
 * @param provider - The video provider
 * @param durationSeconds - Duration in seconds
 * @returns Number of credits required (always rounds up to nearest minute)
 */
export function calculateCreditCost(
  provider: PricingProvider,
  durationSeconds: number
): number {
  const pricing = PROVIDER_PRICING[provider];
  if (!pricing) {
    throw new Error(`Unknown provider: ${provider}`);
  }

  // Round up to nearest minute
  const minutes = Math.ceil(durationSeconds / 60);
  return minutes * pricing.creditMultiplier;
}

/**
 * Calculate the actual USD cost for a video generation (what we pay)
 *
 * @param provider - The video provider
 * @param durationSeconds - Duration in seconds
 * @returns Cost in USD
 */
export function calculateProviderCost(
  provider: PricingProvider,
  durationSeconds: number
): number {
  const pricing = PROVIDER_PRICING[provider];
  if (!pricing) {
    throw new Error(`Unknown provider: ${provider}`);
  }

  return durationSeconds * pricing.costPerSecond;
}

/**
 * Calculate the user-facing USD cost for a video generation
 *
 * @param provider - The video provider
 * @param durationSeconds - Duration in seconds
 * @returns Cost in USD (with markup)
 */
export function calculateUserCost(
  provider: PricingProvider,
  durationSeconds: number
): number {
  const pricing = PROVIDER_PRICING[provider];
  if (!pricing) {
    throw new Error(`Unknown provider: ${provider}`);
  }

  return durationSeconds * pricing.userCostPerSecond;
}

export interface CreditPack {
  id: number;
  credits: number;
  priceUSD: number;
  /** Discount percentage (0-1) */
  discount: number;
  /** Price per credit after discount */
  pricePerCredit: number;
}

/**
 * Credit packs available for purchase
 *
 * Base rate: $1.50 per credit
 * Bulk discounts: 10% for 100+, 20% for 500+
 */
export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 10,
    credits: 10,
    priceUSD: 15,
    discount: 0,
    pricePerCredit: 1.5,
  },
  {
    id: 50,
    credits: 50,
    priceUSD: 75,
    discount: 0,
    pricePerCredit: 1.5,
  },
  {
    id: 100,
    credits: 100,
    priceUSD: 135,
    discount: 0.1,
    pricePerCredit: 1.35,
  },
  {
    id: 500,
    credits: 500,
    priceUSD: 600,
    discount: 0.2,
    pricePerCredit: 1.2,
  },
];

/**
 * Get a credit pack by ID
 */
export function getCreditPack(packId: number): CreditPack | undefined {
  return CREDIT_PACKS.find((pack) => pack.id === packId);
}

/**
 * Get all providers sorted by credit cost (cheapest first)
 */
export function getProvidersByPrice(): PricingProvider[] {
  return (Object.keys(PROVIDER_PRICING) as PricingProvider[]).sort(
    (a, b) => PROVIDER_PRICING[a].creditMultiplier - PROVIDER_PRICING[b].creditMultiplier
  );
}
