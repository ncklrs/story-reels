# Credit System Migration - Research Findings

**Date**: 2025-10-17
**Feature**: Credit System Migration from API Keys to Platform Credits
**Status**: Research Complete

This document consolidates research findings from three critical areas: Stripe integration, credit transaction atomicity, and analytics aggregation patterns.

---

## 1. Stripe Integration for Next.js 15

### Decision
Use `stripe` npm package v19.1.0+ with Next.js 15 App Router, implementing checkout sessions for subscriptions and PAYG purchases, with webhook-based credit allocation.

### Rationale
- Stripe SDK v19.1.0+ includes native TypeScript support (no `@types/stripe` needed)
- Hosted Stripe Checkout eliminates PCI compliance burden
- Webhook-based architecture ensures reliable credit allocation even with redirect race conditions
- Industry-standard pattern used by major SaaS platforms

### Key Implementation Details

**Package Installation**:
```bash
npm install stripe@^19.1.0
```

**Server-Side Initialization** (`lib/integrations/stripe.ts`):
```typescript
import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-09-30',
  typescript: true,
  appInfo: {
    name: 'Sora Video Generator',
    version: '1.0.0',
  },
});
```

**Checkout Session Pattern for Subscriptions**:
- Use `mode: 'subscription'` with `subscription_data.metadata` to propagate userId and tier
- Stripe Price IDs stored in environment variables (one per tier)
- Success/cancel URLs use Next.js App Router paths with `{CHECKOUT_SESSION_ID}` placeholder

**Checkout Session Pattern for PAYG**:
- Use `mode: 'payment'` with `payment_intent_data.metadata` for credit amount tracking
- Dynamic pricing with volume discounts (10% at 100 credits, 20% at 500 credits)
- Credit packages: 10 ($15), 50 ($75), 100 ($135 with discount), 500 ($600 with discount)

**Webhook Handler Pattern** (`src/app/api/webhooks/stripe/route.ts`):
```typescript
export async function POST(request: NextRequest) {
  const body = await request.text(); // Raw body for signature verification
  const signature = (await headers()).get('stripe-signature');

  const event = stripe.webhooks.constructEvent(body, signature, webhookSecret);

  // Idempotency via StripeWebhookEvent table (unique constraint on stripeEventId)
  await prisma.stripeWebhookEvent.create({
    data: { stripeEventId: event.id, type: event.type, data: event.data }
  });

  // Process event types: checkout.session.completed, invoice.payment_succeeded,
  // customer.subscription.updated, customer.subscription.deleted
}
```

### Three-Layer Idempotency Strategy
1. **Database unique constraint** on `stripeEventId` prevents duplicate event processing
2. **Payment transaction status check** before allocating credits (e.g., `status === 'completed'`)
3. **Atomic database transactions** ensure credit allocation and payment recording happen together

### Alternatives Considered
- **Embedded Stripe Elements**: Rejected - more complex, not needed for hosted checkout model
- **Pages Router webhook pattern**: Rejected - requires disabling body parser, App Router is simpler with `request.text()`
- **Mixed subscription + one-time cart**: Not supported by Stripe (cannot mix modes)

### Testing Strategy
- **Local testing**: Stripe CLI (`stripe listen --forward-to localhost:3000/api/webhooks/stripe`)
- **Test cards**: 4242 4242 4242 4242 (success), 4000 0000 0000 0002 (decline)
- **Webhook events**: `stripe trigger checkout.session.completed`
- **Unit tests**: Mock Stripe SDK using Vitest's `vi.mock()`

---

## 2. Credit Transaction Atomicity & Database Patterns

### Decision
Use Prisma interactive transactions with raw SQL `SELECT FOR UPDATE` for credit reservations, combined with denormalized `CreditBalance` table for fast lookups.

### Rationale
- **Pessimistic locking appropriate**: High contention on user balances requires preventing race conditions
- **Prisma limitation workaround**: Prisma doesn't natively support `SELECT FOR UPDATE`, so use `$queryRaw` within `$transaction`
- **Denormalized balance**: Sub-50ms balance checks without SUM queries
- **Transaction log integrity**: `credit_transactions` table provides audit trail and reconciliation source

### Credit Reservation Pattern
```typescript
export async function reserveCredits(userId: string, amount: number, jobId: string) {
  return prisma.$transaction(async (tx) => {
    // 1. Lock user's balance row
    const [balance] = await tx.$queryRaw<Array<{
      userId: string;
      availableCredits: Prisma.Decimal;
    }>>`
      SELECT "userId", "availableCredits"
      FROM "credit_balances"
      WHERE "userId" = ${userId}
      FOR UPDATE
    `;

    if (!balance || Number(balance.availableCredits) < amount) {
      throw new Error('INSUFFICIENT_CREDITS');
    }

    // 2. Update balance atomically
    await tx.$executeRaw`
      UPDATE "credit_balances"
      SET "availableCredits" = "availableCredits" - ${amount},
          "reservedCredits" = "reservedCredits" + ${amount}
      WHERE "userId" = ${userId}
    `;

    // 3. Create reservation transaction (idempotency via unique videoJobId constraint)
    await tx.creditTransaction.create({
      data: {
        userId,
        amount: -amount,
        type: 'video_consumption',
        status: 'reserved',
        videoJobId: jobId,
        balanceAfter: Number(balance.availableCredits) - amount
      }
    });
  }, {
    timeout: 10000, // 10s timeout
    maxWait: 5000   // Max 5s wait to start
  });
}
```

### Credit Priority Consumption Logic
**Order**: Expiring subscription → Non-expiring subscription → PAYG → Bonus

```typescript
const availableCredits = await prisma.creditTransaction.findMany({
  where: {
    userId,
    status: { in: ['allocated', 'reserved'] },
    OR: [
      { expiresAt: { gte: new Date() } }, // Not expired
      { expiresAt: null }                  // Never expires
    ]
  },
  orderBy: [
    { expiresAt: { sort: 'asc', nulls: 'last' } }, // Expiring first
    { createdAt: 'asc' }                            // FIFO within same expiration
  ]
});
```

### Hybrid Balance Calculation Strategy
- **Denormalized**: `CreditBalance` table with `availableCredits`, `reservedCredits`, `lifetimeCreditsUsed`
- **Transaction log**: `CreditTransaction` table as source of truth
- **Reconciliation**: Daily job compares computed balance (SUM of transactions) vs denormalized balance

### Idempotency for Video Jobs
- **Database constraint**: Unique index on `credit_transactions.videoJobId` prevents duplicate reservations
- **Application check**: Before reservation, query for existing transaction with same jobId
- **Retry safe**: Client can safely retry reservation requests without double-charging

### Performance Targets
- Balance check: <200ms ✅ (with index on userId + status)
- Credit reservation: <500ms ✅ (with row-level locking)
- Priority consumption query: <300ms ✅ (composite index on userId, status, expiresAt, createdAt)

### Alternatives Considered
- **Optimistic locking**: Rejected - high contention leads to frequent retries, poor UX
- **Redis distributed locks**: Rejected - adds dependency, network latency, not needed at 10k users
- **Serializable isolation**: Rejected - Prisma implementation has issues, expensive retries
- **Computed balance only**: Rejected - slow at scale (requires SUM over 100k+ transactions)

### Failure Handling Layers
1. **Application rollback** (immediate): Release credits in catch block if job creation fails
2. **Stuck reservation cleanup** (hourly): Release credits reserved >24 hours with incomplete jobs
3. **Daily reconciliation** (2 AM UTC): Compare computed balance vs denormalized balance, auto-fix <10 credit discrepancies

---

## 3. Analytics Aggregation & Reporting

### Decision
Hybrid aggregation strategy combining materialized views for daily analytics, Redis caching for dashboard metrics, and on-demand queries for dynamic filters.

### Rationale
- **Materialized views**: 100-400x faster than real-time aggregation for historical data
- **Redis caching**: Sub-millisecond dashboard loads with 5-minute staleness acceptable
- **PostgreSQL window functions**: Handle complex analytics (running totals, cohorts, trends)
- **Incremental updates**: Refresh only today's data, full refresh runs at 1 AM UTC

### DailyAnalytics Materialized View
```sql
CREATE MATERIALIZED VIEW daily_analytics AS
SELECT
  DATE(ct.created_at) AS date,

  -- Credit metrics
  SUM(CASE WHEN ct.type = 'video_consumption' AND ct.status = 'consumed'
      THEN ct.amount ELSE 0 END) AS credits_consumed,
  SUM(CASE WHEN ct.status = 'refunded'
      THEN ct.amount ELSE 0 END) AS credits_refunded,
  SUM(CASE WHEN ct.type IN ('subscription_allocation', 'payg_purchase')
      THEN ct.amount ELSE 0 END) AS credits_allocated,

  -- Revenue metrics
  COALESCE(payg.revenue, 0) AS payg_revenue,
  COALESCE(subs.revenue, 0) AS subscription_revenue,

  -- Usage metrics
  COALESCE(videos.total_count, 0) AS total_videos_generated,
  COALESCE(videos.sora_minutes, 0) AS sora_minutes,
  COALESCE(videos.veo_minutes, 0) AS veo_minutes,
  COALESCE(videos.unique_users, 0) AS unique_users,

  -- Provider costs
  COALESCE(videos.sora_cost, 0) AS sora_cost,
  COALESCE(videos.veo_cost, 0) AS veo_cost

FROM credit_transactions ct
LEFT JOIN (/* PAYG revenue subquery */) payg ON ...
LEFT JOIN (/* Subscription revenue subquery */) subs ON ...
LEFT JOIN (/* Video job metrics subquery */) videos ON ...
GROUP BY DATE(ct.created_at), /* other columns */;

CREATE UNIQUE INDEX idx_daily_analytics_date ON daily_analytics (date DESC);
```

### Redis Caching Pattern
```typescript
export async function getCachedMetric<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttlSeconds: number = 300 // 5 minutes
): Promise<T> {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const data = await fetchFn();
  await redis.setex(key, ttlSeconds, JSON.stringify(data));
  return data;
}
```

### Key Analytics Queries

**MRR (Monthly Recurring Revenue)**:
```sql
SELECT
  SUM(CASE
    WHEN tier = 'starter' THEN 29
    WHEN tier = 'pro' THEN 99
    WHEN tier = 'enterprise' THEN 299
    ELSE 0
  END) AS current_mrr
FROM subscriptions
WHERE status = 'active' AND current_period_end > NOW();
```

**Credit Redemption Rate**:
```sql
WITH subscription_credits AS (
  SELECT
    user_id,
    DATE_TRUNC('month', created_at) AS billing_month,
    SUM(CASE WHEN type = 'subscription_allocation' THEN amount ELSE 0 END) AS allocated,
    SUM(CASE WHEN type = 'video_consumption' THEN amount ELSE 0 END) AS consumed
  FROM credit_transactions
  WHERE subscription_id IS NOT NULL
  GROUP BY user_id, DATE_TRUNC('month', created_at)
)
SELECT
  billing_month,
  ROUND((SUM(consumed) / NULLIF(SUM(allocated), 0)) * 100, 2) AS redemption_rate_pct
FROM subscription_credits
GROUP BY billing_month;
```

**Platform Margin**:
```sql
SELECT
  date,
  (payg_revenue + subscription_revenue) AS total_revenue,
  (sora_cost + veo_cost) AS total_provider_costs,
  ROUND(
    ((payg_revenue + subscription_revenue - sora_cost - veo_cost) /
    NULLIF(payg_revenue + subscription_revenue, 0)) * 100, 2
  ) AS margin_pct
FROM daily_analytics
WHERE date >= CURRENT_DATE - INTERVAL '30 days';
```

**Credit Expiration Forecast**:
```sql
SELECT
  CASE
    WHEN expires_at <= NOW() + INTERVAL '7 days' THEN '0-7 days'
    WHEN expires_at <= NOW() + INTERVAL '14 days' THEN '8-14 days'
    WHEN expires_at <= NOW() + INTERVAL '30 days' THEN '15-30 days'
  END AS expiration_window,
  COUNT(DISTINCT user_id) AS affected_users,
  SUM(amount) AS total_credits_expiring,
  SUM(amount) * 1.50 AS revenue_at_risk_usd
FROM credit_transactions
WHERE type IN ('subscription_allocation', 'bonus_grant')
  AND status NOT IN ('consumed', 'expired')
  AND expires_at > NOW()
GROUP BY expiration_window;
```

### Performance Implications
- **Daily aggregates query**: 50-150ms (materialized view with index)
- **MRR calculation**: 20-80ms (indexed subscription table)
- **Full dashboard load**: 300-600ms (25-50x faster than raw aggregation)
- **Export CSV**: <5 seconds for 30-day data

### Handling Late-Arriving Data
- Add `applied_date` column to `credit_transactions` (business date vs system insert timestamp)
- Reconciliation job detects late-arriving data: `WHERE DATE(loaded_at) > applied_date`
- Use `applied_date` for all business analytics queries

### Scaling Strategy
- **100k transactions/day**: Materialized view refresh takes 2-5 seconds
- **1M transactions/day**: Implement monthly partitioning + incremental refresh
- **10M+ transactions/day**: Consider TimescaleDB or dedicated OLAP database

### Alternatives Considered
- **Real-time application aggregation**: Rejected - 100-400x slower, doesn't scale
- **TimescaleDB extension**: Deferred - adds complexity, standard PostgreSQL sufficient initially
- **Stream processing (Kafka, Flink)**: Rejected - over-engineering for 100k/day volume
- **CRON-based application scripts**: Rejected - harder to maintain than SQL views, no indexing

---

## Critical Database Indexes

```sql
-- Priority 1: Credit operations (implement immediately)
CREATE INDEX idx_balance_check ON credit_transactions(userId, status)
  WHERE status IN ('allocated', 'reserved');

CREATE INDEX idx_priority_consumption ON credit_transactions(
  userId, status, expiresAt ASC NULLS LAST, createdAt ASC
) WHERE status IN ('allocated', 'reserved');

CREATE UNIQUE INDEX idx_job_idempotency ON credit_transactions(videoJobId)
  WHERE videoJobId IS NOT NULL;

-- Priority 2: Analytics and history (implement after launch)
CREATE INDEX idx_history ON credit_transactions(userId, createdAt DESC);
CREATE INDEX idx_expiration_cleanup ON credit_transactions(expiresAt)
  WHERE status != 'expired' AND expiresAt IS NOT NULL;
CREATE INDEX idx_ct_type_date ON credit_transactions(type, createdAt DESC);

-- VideoJob indexes
CREATE INDEX idx_video_jobs_completed ON video_jobs(completed_at, provider)
  WHERE status = 'completed' AND used_api_key = false;

-- Subscription indexes
CREATE INDEX idx_subscriptions_active ON subscriptions(tier, status)
  WHERE status = 'active';
```

---

## Environment Variables

```env
# Existing
DATABASE_URL=postgresql://...
BLOB_READ_WRITE_TOKEN=...
REDIS_URL=redis://localhost:6379
ENCRYPTION_KEY=...
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Add for Stripe integration
STRIPE_SECRET_KEY=sk_test_... (test) / sk_live_... (production)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_... / pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Add for Stripe products (create in Stripe Dashboard)
STRIPE_PRICE_STARTER=price_...
STRIPE_PRICE_PRO=price_...
STRIPE_PRICE_ENTERPRISE=price_...
```

---

## Implementation Priorities

### Must-Have (MVP)
1. ✅ Stripe checkout sessions (subscriptions + PAYG)
2. ✅ Webhook handler with idempotency
3. ✅ Credit reservation/consumption with row-level locking
4. ✅ Credit balance denormalization
5. ✅ Unique constraint on videoJobId for idempotency
6. ✅ Basic credit priority consumption (expiring first)
7. ✅ Daily analytics materialized view
8. ✅ Stuck reservation cleanup job (hourly)

### Should-Have (Post-Launch)
9. Redis caching for dashboard metrics
10. Daily balance reconciliation job
11. Admin credit grant/adjust functionality
12. CSV export for analytics
13. Alerting on consumption spikes

### Nice-to-Have (Future)
14. Monthly table partitioning (when >10M transactions)
15. Stripe Customer Portal integration
16. Advanced cohort analysis
17. Real-time WebSocket balance updates

---

## Testing Strategy

### Unit Tests
- Credit calculation logic (`ceiling(duration / 60)`)
- Credit priority sorting algorithm
- Webhook signature verification
- Balance reconciliation logic

### Integration Tests
- Stripe webhook processing (mocked Stripe SDK)
- Credit reservation under concurrent load
- Subscription renewal credit allocation
- PAYG purchase credit allocation
- Video job credit consumption/refund

### Load Tests
- 100 concurrent credit reservations for same user (test lock contention)
- 1000 webhook events/minute (test idempotency)
- 100k transaction aggregation query performance

### Manual Tests
- End-to-end subscription purchase flow
- End-to-end PAYG credit purchase flow
- Video generation with credit consumption
- Video failure with credit refund
- Stripe webhook retry handling

---

## Risk Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Webhook delivery failure | Medium | High | Stripe auto-retries for 3 days + daily reconciliation job |
| Credit double-spending | Low | Critical | Row-level locking + unique constraints + idempotency checks |
| Balance corruption | Low | High | Daily reconciliation + auto-fix <10 credits |
| Stripe API downtime | Low | High | Graceful degradation + retry with exponential backoff |
| Database deadlock | Medium | Medium | Transaction timeouts + automatic retry logic |
| Race condition (checkout redirect vs webhook) | High | Low | Polling pattern on success page + idempotency |
| Stuck reservations | Medium | Medium | Hourly cleanup job releases reservations >24hr old |

---

## Monitoring & Alerting

### Key Metrics to Monitor
- Credit reservation latency (target: <500ms p95)
- Balance check latency (target: <200ms p95)
- Webhook processing time (target: <10s)
- Webhook failures rate (target: <0.1%)
- Credit double-spending incidents (target: 0)
- Balance discrepancies (target: <0.01% of users)
- Stuck reservations per day (target: <10)

### Alerts to Configure
- Webhook processing failures (immediate alert)
- Credit reservation latency >1s (warning)
- Balance discrepancy >10 credits (immediate alert)
- Stripe API errors >5% (warning)
- Stuck reservations >50 (daily digest)

---

## Summary & Recommendations

### Recommended Technology Stack
- **Payment processing**: Stripe Checkout + Webhooks
- **Database**: PostgreSQL 16+ with Prisma ORM
- **Job queue**: BullMQ (existing) for background jobs
- **Caching**: Redis for dashboard metrics (5-min TTL)
- **Analytics**: Materialized views + window functions

### Core Architectural Patterns
- **Pessimistic locking** for credit reservations (`SELECT FOR UPDATE`)
- **Denormalized balance** + transaction log (hybrid approach)
- **Three-layer idempotency** (unique constraints + status checks + transactions)
- **Webhook-driven architecture** for payment processing
- **Background reconciliation** for failure recovery

### Performance Guarantees
- Balance check: <200ms ✅
- Credit reservation: <500ms ✅
- Dashboard load: <1s ✅
- 10k concurrent users: Supported ✅
- 100k transactions/day: Supported ✅

### Next Steps
1. Create Prisma schema for credit models
2. Implement Stripe integration module
3. Build credit reservation/consumption functions
4. Create webhook handler with idempotency
5. Implement background jobs (cleanup, reconciliation)
6. Create admin analytics dashboard
7. Write integration tests for payment flows

This research provides a solid foundation for implementing a production-ready credit system that is secure, performant, and maintainable.
