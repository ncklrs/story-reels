import Stripe from 'stripe';
import { getCreditPack, CREDIT_PACKS } from '../pricing';

/**
 * Stripe Payment Integration
 *
 * Provides Stripe SDK wrapper for credit purchases and subscription management.
 *
 * Environment variables:
 * - STRIPE_SECRET_KEY: Your Stripe secret key (required)
 * - STRIPE_WEBHOOK_SECRET: Webhook signing secret (required for webhooks)
 * - NEXT_PUBLIC_APP_URL: Base URL for success/cancel redirects
 */

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('[Stripe] STRIPE_SECRET_KEY not set - Stripe integration will not work');
}

/**
 * Stripe client instance
 */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-12-15.clover',
  typescript: true,
});

/**
 * Create a Stripe Checkout session for credit purchase
 *
 * @param params - Checkout parameters
 * @returns Checkout session URL
 */
export async function createCheckoutSession(params: {
  userId: string;
  userEmail?: string;
  creditPackId: number;
  successUrl?: string;
  cancelUrl?: string;
}): Promise<{ url: string; sessionId: string }> {
  const { userId, userEmail, creditPackId, successUrl, cancelUrl } = params;

  const creditPack = getCreditPack(creditPackId);
  if (!creditPack) {
    throw new Error(`Invalid credit pack ID: ${creditPackId}`);
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: userEmail,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: `${creditPack.credits} Credits`,
            description: creditPack.discount > 0
              ? `${creditPack.credits} video generation credits (${(creditPack.discount * 100).toFixed(0)}% discount)`
              : `${creditPack.credits} video generation credits`,
          },
          unit_amount: Math.round(creditPack.priceUSD * 100), // Stripe expects cents
        },
        quantity: 1,
      },
    ],
    metadata: {
      userId,
      creditPackId: creditPackId.toString(),
      creditAmount: creditPack.credits.toString(),
      type: 'credit_purchase',
    },
    success_url: successUrl || `${baseUrl}/credits/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: cancelUrl || `${baseUrl}/credits/buy`,
  });

  if (!session.url) {
    throw new Error('Failed to create checkout session URL');
  }

  console.log('[Stripe] Checkout session created', {
    sessionId: session.id,
    userId,
    credits: creditPack.credits,
    amount: creditPack.priceUSD,
  });

  return {
    url: session.url,
    sessionId: session.id,
  };
}

/**
 * Create a Stripe Customer Portal session for subscription management
 *
 * @param customerId - Stripe customer ID
 * @param returnUrl - URL to redirect to after portal
 * @returns Portal session URL
 */
export async function createCustomerPortalSession(
  customerId: string,
  returnUrl?: string
): Promise<string> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl || `${baseUrl}/settings/billing`,
  });

  console.log('[Stripe] Customer portal session created', {
    customerId,
    sessionId: session.id,
  });

  return session.url;
}

/**
 * Construct and verify a Stripe webhook event
 *
 * @param payload - Raw request body as string
 * @param signature - Stripe-Signature header value
 * @returns Verified Stripe event
 */
export function constructWebhookEvent(
  payload: string | Buffer,
  signature: string
): Stripe.Event {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    throw new Error('STRIPE_WEBHOOK_SECRET not configured');
  }

  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}

/**
 * Retrieve a checkout session by ID
 *
 * @param sessionId - Stripe checkout session ID
 * @returns Checkout session
 */
export async function getCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session> {
  return await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ['line_items', 'customer'],
  });
}

/**
 * Create or retrieve a Stripe customer for a user
 *
 * @param userId - Our internal user ID
 * @param email - User's email
 * @param name - User's name (optional)
 * @returns Stripe customer ID
 */
export async function getOrCreateCustomer(
  userId: string,
  email: string,
  name?: string
): Promise<string> {
  // Search for existing customer by metadata
  const existingCustomers = await stripe.customers.search({
    query: `metadata['userId']:'${userId}'`,
    limit: 1,
  });

  if (existingCustomers.data.length > 0) {
    console.log('[Stripe] Found existing customer', {
      userId,
      customerId: existingCustomers.data[0].id,
    });
    return existingCustomers.data[0].id;
  }

  // Create new customer
  const customer = await stripe.customers.create({
    email,
    name,
    metadata: {
      userId,
    },
  });

  console.log('[Stripe] Created new customer', {
    userId,
    customerId: customer.id,
  });

  return customer.id;
}

/**
 * Get payment intent details
 *
 * @param paymentIntentId - Stripe payment intent ID
 * @returns Payment intent
 */
export async function getPaymentIntent(paymentIntentId: string): Promise<Stripe.PaymentIntent> {
  return await stripe.paymentIntents.retrieve(paymentIntentId);
}

/**
 * List recent charges for a customer
 *
 * @param customerId - Stripe customer ID
 * @param limit - Number of charges to return
 * @returns List of charges
 */
export async function listCustomerCharges(
  customerId: string,
  limit: number = 10
): Promise<Stripe.Charge[]> {
  const charges = await stripe.charges.list({
    customer: customerId,
    limit,
  });

  return charges.data;
}

/**
 * Export credit packs for UI consumption
 */
export { CREDIT_PACKS } from '../pricing';
