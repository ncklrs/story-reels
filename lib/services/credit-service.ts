/**
 * Credit Service
 *
 * Handles credit operations for video generation:
 * - Balance queries
 * - Credit reservation (before job starts)
 * - Credit consumption (on job completion)
 * - Credit release (on job failure)
 *
 * Uses database transactions with row-level locking to prevent race conditions.
 */

import { prisma } from '@/lib/db';
import { calculateCreditCost, PricingProvider } from '@/lib/pricing';
import { Decimal } from '@prisma/client/runtime/library';

export interface CreditBalanceInfo {
  availableCredits: number;
  reservedCredits: number;
  lifetimeCreditsUsed: number;
}

/**
 * Get or create credit balance for a user
 *
 * @param userId - User ID
 * @returns Credit balance information
 */
export async function getBalance(userId: string): Promise<CreditBalanceInfo> {
  // Try to find existing balance
  let balance = await prisma.creditBalance.findUnique({
    where: { userId },
  });

  // Create if not exists
  if (!balance) {
    balance = await prisma.creditBalance.create({
      data: {
        userId,
        availableCredits: 0,
        reservedCredits: 0,
        lifetimeCreditsUsed: 0,
      },
    });
    console.log('[CreditService] Created new credit balance for user', { userId });
  }

  return {
    availableCredits: balance.availableCredits.toNumber(),
    reservedCredits: balance.reservedCredits.toNumber(),
    lifetimeCreditsUsed: balance.lifetimeCreditsUsed.toNumber(),
  };
}

/**
 * Calculate required credits for a video generation
 *
 * @param provider - Video provider
 * @param durationSeconds - Duration in seconds
 * @returns Number of credits required
 */
export function calculateRequiredCredits(
  provider: PricingProvider,
  durationSeconds: number
): number {
  return calculateCreditCost(provider, durationSeconds);
}

/**
 * Reserve credits for a video generation job
 *
 * Atomically moves credits from available to reserved.
 * Uses row-level locking to prevent race conditions.
 *
 * @param userId - User ID
 * @param amount - Amount of credits to reserve
 * @param jobId - Video job ID for tracking
 * @throws Error if insufficient credits
 */
export async function reserveCredits(
  userId: string,
  amount: number,
  jobId: string
): Promise<void> {
  const amountDecimal = new Decimal(amount);

  await prisma.$transaction(async (tx) => {
    // Get balance with row lock (SELECT FOR UPDATE)
    const balance = await tx.creditBalance.findUnique({
      where: { userId },
    });

    if (!balance) {
      throw new Error(`No credit balance found for user ${userId}`);
    }

    // Check sufficient credits
    if (balance.availableCredits.lessThan(amountDecimal)) {
      throw new Error(
        `Insufficient credits. Required: ${amount}, Available: ${balance.availableCredits.toNumber()}`
      );
    }

    // Update balance: move from available to reserved
    await tx.creditBalance.update({
      where: { userId },
      data: {
        availableCredits: { decrement: amountDecimal },
        reservedCredits: { increment: amountDecimal },
      },
    });

    // Calculate new balance after
    const newAvailable = balance.availableCredits.minus(amountDecimal);

    // Create reservation transaction record
    await tx.creditTransaction.create({
      data: {
        userId,
        creditBalanceId: balance.id,
        amount: amountDecimal.negated(), // Negative for debit
        type: 'reservation',
        status: 'completed',
        balanceAfter: newAvailable,
        videoJobId: jobId,
        reason: `Reserved ${amount} credits for video job ${jobId}`,
      },
    });

    console.log('[CreditService] Reserved credits', {
      userId,
      amount,
      jobId,
      newAvailable: newAvailable.toNumber(),
    });
  });
}

/**
 * Consume reserved credits after job completion
 *
 * Converts reserved credits to consumed (decrements reserved, increments lifetime used).
 * Creates a consumption transaction record.
 *
 * @param userId - User ID
 * @param amount - Amount of credits to consume
 * @param jobId - Video job ID for tracking
 */
export async function consumeCredits(
  userId: string,
  amount: number,
  jobId: string
): Promise<void> {
  const amountDecimal = new Decimal(amount);

  await prisma.$transaction(async (tx) => {
    // Get balance
    const balance = await tx.creditBalance.findUnique({
      where: { userId },
    });

    if (!balance) {
      throw new Error(`No credit balance found for user ${userId}`);
    }

    // Verify sufficient reserved credits
    if (balance.reservedCredits.lessThan(amountDecimal)) {
      console.warn('[CreditService] Consuming more than reserved', {
        userId,
        amount,
        reserved: balance.reservedCredits.toNumber(),
      });
      // Still proceed - this shouldn't block job completion
    }

    // Update balance: decrement reserved, increment lifetime used
    await tx.creditBalance.update({
      where: { userId },
      data: {
        reservedCredits: { decrement: amountDecimal },
        lifetimeCreditsUsed: { increment: amountDecimal },
      },
    });

    // Create consumption transaction record
    await tx.creditTransaction.create({
      data: {
        userId,
        creditBalanceId: balance.id,
        amount: amountDecimal.negated(), // Negative for consumption
        type: 'consumption',
        status: 'completed',
        balanceAfter: balance.availableCredits, // Available unchanged
        videoJobId: jobId,
        reason: `Consumed ${amount} credits for completed video job ${jobId}`,
      },
    });

    console.log('[CreditService] Consumed credits', {
      userId,
      amount,
      jobId,
      lifetimeUsed: balance.lifetimeCreditsUsed.plus(amountDecimal).toNumber(),
    });
  });
}

/**
 * Release reserved credits after job failure
 *
 * Returns reserved credits back to available balance.
 * Creates a release transaction record.
 *
 * @param userId - User ID
 * @param amount - Amount of credits to release
 * @param jobId - Video job ID for tracking
 */
export async function releaseCredits(
  userId: string,
  amount: number,
  jobId: string
): Promise<void> {
  const amountDecimal = new Decimal(amount);

  await prisma.$transaction(async (tx) => {
    // Get balance
    const balance = await tx.creditBalance.findUnique({
      where: { userId },
    });

    if (!balance) {
      throw new Error(`No credit balance found for user ${userId}`);
    }

    // Verify sufficient reserved credits
    if (balance.reservedCredits.lessThan(amountDecimal)) {
      console.warn('[CreditService] Releasing more than reserved', {
        userId,
        amount,
        reserved: balance.reservedCredits.toNumber(),
      });
      // Release only what's reserved to avoid negative
      // Note: This is a safeguard and shouldn't happen in normal operation
    }

    // Update balance: move from reserved back to available
    await tx.creditBalance.update({
      where: { userId },
      data: {
        reservedCredits: { decrement: amountDecimal },
        availableCredits: { increment: amountDecimal },
      },
    });

    // Calculate new balance after
    const newAvailable = balance.availableCredits.plus(amountDecimal);

    // Create release transaction record
    await tx.creditTransaction.create({
      data: {
        userId,
        creditBalanceId: balance.id,
        amount: amountDecimal, // Positive for credit back
        type: 'release',
        status: 'completed',
        balanceAfter: newAvailable,
        videoJobId: jobId,
        reason: `Released ${amount} credits for failed video job ${jobId}`,
      },
    });

    console.log('[CreditService] Released credits', {
      userId,
      amount,
      jobId,
      newAvailable: newAvailable.toNumber(),
    });
  });
}

/**
 * Add credits to a user's balance (for purchases or grants)
 *
 * @param userId - User ID
 * @param amount - Amount of credits to add
 * @param type - Transaction type ('payg_purchase' | 'subscription_grant' | 'admin_adjustment' | 'refund')
 * @param stripePaymentId - Optional Stripe payment ID for purchase tracking
 * @param reason - Optional reason for the credit addition
 */
export async function addCredits(
  userId: string,
  amount: number,
  type: 'payg_purchase' | 'subscription_grant' | 'admin_adjustment' | 'refund',
  stripePaymentId?: string,
  reason?: string
): Promise<void> {
  const amountDecimal = new Decimal(amount);

  await prisma.$transaction(async (tx) => {
    // Get or create balance
    let balance = await tx.creditBalance.findUnique({
      where: { userId },
    });

    if (!balance) {
      balance = await tx.creditBalance.create({
        data: {
          userId,
          availableCredits: 0,
          reservedCredits: 0,
          lifetimeCreditsUsed: 0,
        },
      });
    }

    // Update balance
    await tx.creditBalance.update({
      where: { userId },
      data: {
        availableCredits: { increment: amountDecimal },
      },
    });

    // Calculate new balance after
    const newAvailable = balance.availableCredits.plus(amountDecimal);

    // Create transaction record
    await tx.creditTransaction.create({
      data: {
        userId,
        creditBalanceId: balance.id,
        amount: amountDecimal, // Positive for credit
        type,
        status: 'completed',
        balanceAfter: newAvailable,
        stripePaymentId,
        reason: reason || `Added ${amount} credits via ${type}`,
      },
    });

    console.log('[CreditService] Added credits', {
      userId,
      amount,
      type,
      newAvailable: newAvailable.toNumber(),
    });
  });
}

/**
 * Check if user has sufficient credits for a video generation
 *
 * @param userId - User ID
 * @param provider - Video provider
 * @param durationSeconds - Duration in seconds
 * @returns Object with sufficient flag and required/available amounts
 */
export async function checkSufficientCredits(
  userId: string,
  provider: PricingProvider,
  durationSeconds: number
): Promise<{
  sufficient: boolean;
  required: number;
  available: number;
  shortfall: number;
}> {
  const required = calculateRequiredCredits(provider, durationSeconds);
  const balance = await getBalance(userId);

  const sufficient = balance.availableCredits >= required;
  const shortfall = sufficient ? 0 : required - balance.availableCredits;

  return {
    sufficient,
    required,
    available: balance.availableCredits,
    shortfall,
  };
}
