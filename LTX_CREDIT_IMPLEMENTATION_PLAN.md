# Implementation Plan: LTX-2 + Credit-Based Subscription System

## Overview

Add **LTX-2 via Fal.ai** as the primary video generation provider and implement a **credit-based subscription system** with Stripe, building on the existing `CREDIT_SYSTEM_SPEC.md`.

## Key Decisions

| Decision | Choice |
|----------|--------|
| LTX Hosting | Fal.ai API (managed, ~$0.019/sec) |
| Billing Model | Credit-based with packs ($10, $25, $50, $100) |
| External API Markup | 2x (100% margin) |
| Default Provider | LTX (cheapest, open-source) |

## Pricing Structure (2x Markup)

| Provider | Model | Our Cost | User Cost | Credits/min |
|----------|-------|----------|-----------|-------------|
| **LTX** | ltx-video-13b | $0.019/sec | $0.038/sec | **1 credit** |
| Veo | veo-3.1 | $0.015/sec | $0.03/sec | 1 credit |
| Sora | sora-2 | $0.10/sec | $0.20/sec | **5 credits** |
| Sora | sora-2-pro | $0.20/sec | $0.40/sec | **10 credits** |

> **Note:** LTX/Veo use standard rate (1 credit/min). Sora uses premium multiplier to maintain margin.

---

## Phase 1: LTX-2 Integration (Week 1)

### New Files

**`lib/integrations/fal.ts`** - Fal.ai LTX-2 client
```typescript
// Pattern follows existing sora.ts and veo.ts
export interface LtxGenerateRequest {
  prompt: string;
  model: 'ltx-video-13b' | 'ltx-video-2b';
  duration: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '720p' | '1080p';
  imageReference?: string; // For image-to-video
}

export async function generateLtxVideo(apiKey: string, request: LtxGenerateRequest): Promise<{ jobId: string }>;
export async function getLtxVideoStatus(apiKey: string, jobId: string): Promise<LtxVideoResponse>;
export function calculateLtxCost(seconds: number, model: string): number;
```

**`lib/pricing.ts`** - Centralized pricing config
```typescript
export const PROVIDER_PRICING = {
  ltx: { costPerSecond: 0.019, userCostPerSecond: 0.038, creditMultiplier: 1 },
  veo: { costPerSecond: 0.015, userCostPerSecond: 0.03, creditMultiplier: 1 },
  sora: { costPerSecond: 0.10, userCostPerSecond: 0.20, creditMultiplier: 5 },
  'sora-pro': { costPerSecond: 0.20, userCostPerSecond: 0.40, creditMultiplier: 10 },
};
```

### Modified Files

| File | Changes |
|------|---------|
| `lib/types.ts` | Add `'ltx'` to `VideoProvider`, add `LtxGenerateRequest` |
| `workers/video-generation-worker.ts` | Add LTX provider handling in `initiateVideoGeneration()` |
| `src/app/api/video/generate/route.ts` | Support `provider: 'ltx'`, default to LTX |
| `lib/integrations/errors.ts` | Add `handleFalError()` for Fal.ai errors |
| `.env` | Add `FAL_API_KEY`, `FAL_MOCK_MODE` |

### Fal.ai API Pattern
```
POST https://queue.fal.run/fal-ai/ltx-video
Header: Authorization: Key ${FAL_API_KEY}
→ Returns: { request_id: string }

GET https://queue.fal.run/fal-ai/ltx-video/requests/{request_id}/status
→ Returns: { status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED', response?: { video: { url } } }
```

---

## Phase 2: Database Schema (Week 2)

### New Models (from CREDIT_SYSTEM_SPEC.md)

Add to `prisma/schema.prisma`:
- `Subscription` - Stripe subscription tracking
- `CreditBalance` - User credit balance
- `CreditTransaction` - Credit history (reserve/consume/refund)
- `PaymentTransaction` - Payment history
- `StripeWebhookEvent` - Webhook idempotency

### VideoJob Updates

```prisma
model VideoJob {
  // Add provider 'ltx'
  provider          String    // 'sora' | 'veo' | 'ltx'

  // Credit tracking
  estimatedCredits  Decimal?  @db.Decimal(10, 2)
  actualCredits     Decimal?  @db.Decimal(10, 2)
  costUSD           Decimal?  @db.Decimal(10, 4)
  usedApiKey        Boolean   @default(false)
  creditReserved    Boolean   @default(false)
  creditConsumed    Boolean   @default(false)
}
```

---

## Phase 3: Stripe Integration (Week 3-4)

### New Files

**`lib/integrations/stripe.ts`**
```typescript
import Stripe from 'stripe';
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function createCheckoutSession(params): Promise<string>;
export async function createCustomerPortalSession(customerId): Promise<string>;
export async function handleWebhookEvent(event: Stripe.Event): Promise<void>;
```

### Stripe Products to Create

| Product | Price | Credits |
|---------|-------|---------|
| Credit Pack - 10 | $15 | 10 |
| Credit Pack - 50 | $75 | 50 |
| Credit Pack - 100 | $135 (10% off) | 100 |
| Credit Pack - 500 | $600 (20% off) | 500 |

### Webhook Events to Handle

- `checkout.session.completed` → Allocate credits
- `invoice.payment_succeeded` → Subscription renewal
- `customer.subscription.deleted` → Cancel subscription
- `charge.dispute.created` → Freeze account

---

## Phase 4: Credit Service (Week 5)

### New Files

**`lib/services/credit-service.ts`**
```typescript
export async function getBalance(userId: string): Promise<CreditBalance>;
export async function reserveCredits(userId: string, amount: number, jobId: string): Promise<void>;
export async function consumeCredits(userId: string, amount: number, jobId: string): Promise<void>;
export async function releaseCredits(userId: string, amount: number, jobId: string): Promise<void>;
export function calculateRequiredCredits(provider: VideoProvider, durationSeconds: number): number;
```

### Credit Calculation Logic

```typescript
function calculateRequiredCredits(provider: VideoProvider, durationSeconds: number): number {
  const pricing = PROVIDER_PRICING[provider];
  const minutes = Math.ceil(durationSeconds / 60);
  return minutes * pricing.creditMultiplier;
}

// Examples:
// 30s LTX video = 1 credit (1 min * 1x)
// 90s LTX video = 2 credits (2 min * 1x)
// 30s Sora video = 5 credits (1 min * 5x)
// 90s Sora video = 10 credits (2 min * 5x)
```

---

## Phase 5: API Routes (Week 6)

### New Routes

```
POST /api/credits/balance        - Get balance
GET  /api/credits/transactions   - Transaction history
POST /api/payments/checkout      - Create Stripe checkout for credit purchase
POST /api/webhooks/stripe        - Stripe webhook handler
```

### Updated Routes

| Route | Changes |
|-------|---------|
| `POST /api/video/generate` | Check credits, reserve before queueing |
| `GET /api/video/status/[jobId]` | Show credit consumption |

---

## Phase 6: Worker Updates (Week 7)

### Credit Integration Flow

```typescript
// In video-generation-worker.ts

// On job start:
await updateVideoJob(jobId, { status: 'processing' });

// On job complete:
if (job.data.creditReserved) {
  await consumeCredits(job.data.userId, job.data.estimatedCredits, jobId);
}

// On job failure:
if (job.data.creditReserved) {
  await releaseCredits(job.data.userId, job.data.estimatedCredits, jobId);
}
```

---

## Phase 7: UI Updates (Week 8)

### Provider Selector
- Default to LTX (show as "Standard - 1 credit/min")
- Sora as "Premium - 5 credits/min"
- Show estimated credit cost before generation

### Credit Balance Display
- Header: "Credits: 47.5"
- Breakdown: subscription vs purchased

### Purchase UI
- Credit pack cards with discounts highlighted
- Stripe Checkout redirect

---

## Critical Files Summary

| File | Action |
|------|--------|
| `lib/integrations/fal.ts` | **CREATE** - LTX-2 integration |
| `lib/pricing.ts` | **CREATE** - Centralized pricing |
| `lib/services/credit-service.ts` | **CREATE** - Credit operations |
| `lib/integrations/stripe.ts` | **CREATE** - Stripe SDK wrapper |
| `prisma/schema.prisma` | **MODIFY** - Add credit models |
| `lib/types.ts` | **MODIFY** - Add 'ltx' provider |
| `workers/video-generation-worker.ts` | **MODIFY** - LTX + credits |
| `src/app/api/video/generate/route.ts` | **MODIFY** - Credit check/reserve |
| `src/app/api/webhooks/stripe/route.ts` | **CREATE** - Webhook handler |

---

## Verification Plan

### Phase 1 (LTX)
1. Set `FAL_MOCK_MODE=true`, generate video with provider='ltx'
2. Verify job queues, worker processes, video downloads
3. Test with real Fal.ai API key

### Phase 2-4 (Credits)
1. Run Prisma migration, verify models created
2. Use Stripe CLI: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
3. Test credit purchase flow end-to-end
4. Verify idempotency (replay webhooks)

### Phase 5-7 (Integration)
1. Generate video with credits (not API key)
2. Verify credit reserved → consumed on success
3. Verify credit released on failure
4. Test insufficient credits error

### Load Testing
- Concurrent credit reservations (race conditions)
- Webhook processing under load

---

## Migration Notes

- **Keep Shopify billing** for embedded app users (separate code path)
- **Feature flag**: `BILLING_MODE=stripe|shopify|hybrid`
- Existing users continue with API keys until hybrid period ends (per CREDIT_SYSTEM_SPEC.md)

---

## Environment Variables

```bash
# Fal.ai
FAL_API_KEY=fal_...
FAL_MOCK_MODE=false

# Stripe
STRIPE_SECRET_KEY=sk_...
STRIPE_PUBLISHABLE_KEY=pk_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Feature flags
BILLING_MODE=stripe  # stripe | shopify | hybrid
DEFAULT_PROVIDER=ltx # ltx | sora | veo
```

---

## Timeline

| Week | Phase | Deliverable |
|------|-------|-------------|
| 1 | LTX Integration | LTX generating videos via Fal.ai |
| 2 | Database | Credit schema migrated |
| 3-4 | Stripe | Payments working |
| 5 | Credit Service | Reserve/consume/release working |
| 6 | API Routes | Full API surface |
| 7 | Worker | End-to-end credit flow |
| 8 | UI | User-facing credit features |

**Total: 8 weeks to MVP**
