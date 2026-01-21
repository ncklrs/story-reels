import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import Stripe from 'stripe';
import { constructWebhookEvent } from '@/lib/integrations/stripe';
import { prisma } from '@/lib/db';
import { addCredits } from '@/lib/services/credit-service';

/**
 * POST /api/webhooks/stripe
 *
 * Stripe webhook handler for payment events.
 * Processes checkout.session.completed to allocate credits.
 */
export async function POST(request: NextRequest) {
  try {
    // Get raw body for signature verification
    const body = await request.text();
    const headersList = await headers();
    const signature = headersList.get('stripe-signature');

    if (!signature) {
      console.error('[Stripe Webhook] Missing stripe-signature header');
      return NextResponse.json(
        { error: 'Missing stripe-signature header' },
        { status: 400 }
      );
    }

    // Verify and construct event
    let event: Stripe.Event;
    try {
      event = constructWebhookEvent(body, signature);
    } catch (err: any) {
      console.error('[Stripe Webhook] Signature verification failed:', err.message);
      return NextResponse.json(
        { error: `Webhook signature verification failed: ${err.message}` },
        { status: 400 }
      );
    }

    // Check for idempotency - have we already processed this event?
    const existingEvent = await prisma.stripeWebhookEvent.findUnique({
      where: { stripeEventId: event.id },
    });

    if (existingEvent?.processed) {
      console.log('[Stripe Webhook] Event already processed', { eventId: event.id });
      return NextResponse.json({ received: true, status: 'already_processed' });
    }

    // Store event for idempotency tracking
    const webhookEvent = await prisma.stripeWebhookEvent.upsert({
      where: { stripeEventId: event.id },
      update: {},
      create: {
        stripeEventId: event.id,
        type: event.type,
        data: event.data.object as any,
        processed: false,
      },
    });

    // Process event based on type
    try {
      switch (event.type) {
        case 'checkout.session.completed': {
          await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
          break;
        }
        // Add more event handlers as needed
        default:
          console.log('[Stripe Webhook] Unhandled event type:', event.type);
      }

      // Mark event as processed
      await prisma.stripeWebhookEvent.update({
        where: { id: webhookEvent.id },
        data: { processed: true },
      });

      console.log('[Stripe Webhook] Event processed successfully', {
        eventId: event.id,
        type: event.type,
      });
    } catch (processingError: any) {
      console.error('[Stripe Webhook] Event processing failed:', processingError);
      // Don't mark as processed - allow retry
      return NextResponse.json(
        { error: 'Event processing failed', details: processingError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('[Stripe Webhook] Unexpected error:', error);
    return NextResponse.json(
      { error: 'Webhook handler failed' },
      { status: 500 }
    );
  }
}

/**
 * Handle checkout.session.completed event
 * Allocates credits to user based on purchase metadata
 */
async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const { userId, creditAmount, creditPackId, type } = session.metadata || {};

  // Validate this is a credit purchase
  if (type !== 'credit_purchase') {
    console.log('[Stripe Webhook] Not a credit purchase, skipping', { type });
    return;
  }

  if (!userId || !creditAmount) {
    console.error('[Stripe Webhook] Missing required metadata', { userId, creditAmount });
    throw new Error('Missing required metadata: userId or creditAmount');
  }

  const credits = parseFloat(creditAmount);
  if (isNaN(credits) || credits <= 0) {
    throw new Error(`Invalid credit amount: ${creditAmount}`);
  }

  // Check if payment was successful
  if (session.payment_status !== 'paid') {
    console.log('[Stripe Webhook] Payment not completed', {
      status: session.payment_status,
    });
    return;
  }

  // Add credits to user balance
  await addCredits(
    userId,
    credits,
    'payg_purchase',
    session.payment_intent as string || undefined,
    `Purchased ${credits} credits (Pack: ${creditPackId})`
  );

  // Create payment transaction record
  await prisma.paymentTransaction.create({
    data: {
      userId,
      amount: (session.amount_total || 0) / 100, // Convert from cents
      credits,
      type: 'credit_purchase',
      status: 'completed',
      stripePaymentIntentId: session.payment_intent as string || null,
      metadata: {
        creditPackId,
        customerEmail: session.customer_email,
        stripeSessionId: session.id,
      },
    },
  });

  console.log('[Stripe Webhook] Credits allocated', {
    userId,
    credits,
    sessionId: session.id,
    amount: (session.amount_total || 0) / 100,
  });
}
