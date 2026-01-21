# Credit System Migration - Product Requirements Document

**Version:** 1.0
**Date:** 2025-10-17
**Status:** Draft for Review

## Executive Summary

This document specifies the migration from a user-provided API key model to a platform-managed credit-based billing system. The migration enables monetization through subscription tiers and pay-as-you-go credits while maintaining a 60-day hybrid transition period.

## Table of Contents

1. [Core Functional Requirements](#1-core-functional-requirements)
2. [Non-Functional Requirements](#2-non-functional-requirements)
3. [Database Schema Changes](#3-database-schema-changes)
4. [API Endpoints](#4-api-endpoints)
5. [User Flows](#5-user-flows)
6. [Migration Plan](#6-migration-plan)
7. [Security Considerations](#7-security-considerations)
8. [Open Questions](#8-open-questions)

---

## 1. CORE FUNCTIONAL REQUIREMENTS

### 1.1 Credit System - Account Balance Management

**CR-001**: WHEN a new user registers for a Free tier account THE SYSTEM SHALL create a credit balance record initialized to 5.0 credits WHERE the credits are marked as "welcome bonus" type.

**CR-002**: WHEN a user subscribes to the Starter tier ($29/month) THE SYSTEM SHALL allocate 30.0 credits to their account WHERE credits are marked with the billing period start and end dates.

**CR-003**: WHEN a user subscribes to the Pro tier ($99/month) THE SYSTEM SHALL allocate 150.0 credits to their account WHERE credits are marked with the billing period start and end dates.

**CR-004**: WHEN a user subscribes to the Enterprise tier ($299/month) THE SYSTEM SHALL allocate 600.0 credits to their account WHERE credits are marked with the billing period start and end dates.

**CR-005**: WHEN a user's billing period ends THE SYSTEM SHALL expire all unused subscription credits WHERE the credits have not been consumed and were allocated during that billing period.

**CR-006**: WHEN a user purchases Pay-As-You-Go (PAYG) credits THE SYSTEM SHALL add credits to their balance WHERE credits are marked as "payg" type and have no expiration date.

**CR-007**: WHEN calculating available balance THE SYSTEM SHALL sum all non-expired credits (subscription + PAYG + bonus) WHERE credits have not been consumed or reserved.

**CR-008**: WHEN a user views their credit balance THE SYSTEM SHALL display separate breakdowns for subscription credits, PAYG credits, and bonus credits WHERE each category shows remaining balance and expiration date if applicable.

### 1.2 Credit Pricing & Packages

**CR-009**: WHEN a user purchases PAYG credits THE SYSTEM SHALL charge $1.50 per credit WHERE payment is processed immediately via Stripe.

**CR-010**: WHEN a user purchases 100 or more PAYG credits in a single transaction THE SYSTEM SHALL apply a 10% discount WHERE the effective rate becomes $1.35 per credit.

**CR-011**: WHEN a user purchases 500 or more PAYG credits in a single transaction THE SYSTEM SHALL apply a 20% discount WHERE the effective rate becomes $1.20 per credit.

**CR-012**: WHEN displaying PAYG credit packages THE SYSTEM SHALL show pre-configured options: 10 credits ($15), 50 credits ($75), 100 credits ($135), 500 credits ($600) WHERE bulk discount is clearly indicated.

**CR-013**: WHEN a user has an active subscription THE SYSTEM SHALL allow purchasing additional PAYG credits WHERE PAYG credits are consumed after subscription credits are exhausted.

### 1.3 Credit Consumption - Video Generation

**CR-014**: WHEN a user initiates a video generation request THE SYSTEM SHALL calculate required credits as `ceiling(duration_in_seconds / 60)` WHERE 1 credit equals 1 minute of video.

**CR-015**: WHEN a video generation is 1-60 seconds THE SYSTEM SHALL reserve 1.0 credit WHERE partial minutes are rounded up.

**CR-016**: WHEN a video generation is 61-120 seconds THE SYSTEM SHALL reserve 2.0 credits WHERE partial minutes are rounded up.

**CR-017**: WHEN calculating credits for Sora video generation THE SYSTEM SHALL use the same per-second rate as Veo WHERE both providers consume credits at $1.50/minute.

**CR-018**: WHEN calculating credits for any resolution or quality setting THE SYSTEM SHALL use the same per-second rate WHERE resolution does not affect credit consumption in v1.

**CR-019**: WHEN a user has insufficient credits THE SYSTEM SHALL block the video generation request WHERE available balance is less than required credits and return error code "INSUFFICIENT_CREDITS".

**CR-020**: WHEN a video generation job is queued THE SYSTEM SHALL reserve the required credits WHERE credits are locked but not consumed until job completion.

**CR-021**: WHEN a video generation job completes successfully THE SYSTEM SHALL consume the reserved credits WHERE credit transaction is recorded with job ID, actual duration, provider, and timestamp.

**CR-022**: WHEN a video generation job fails THE SYSTEM SHALL release all reserved credits WHERE credits are returned to available balance and transaction is marked as "refunded".

**CR-023**: WHEN consuming credits THE SYSTEM SHALL prioritize in order: (1) expiring subscription credits, (2) non-expiring subscription credits, (3) PAYG credits, (4) bonus credits WHERE oldest expiring credits are used first.

**CR-024**: WHEN a video generation is interrupted or cancelled THE SYSTEM SHALL release reserved credits WHERE credits are returned within 60 seconds of cancellation.

### 1.4 Credit Validation & Reservation System

**CR-025**: WHEN a user initiates video generation THE SYSTEM SHALL check available balance in a database transaction WHERE the check and reservation occur atomically to prevent race conditions.

**CR-026**: WHEN reserving credits THE SYSTEM SHALL create a "pending" credit transaction record WHERE the record includes userId, jobId, amount, status="reserved", and createdAt timestamp.

**CR-027**: WHEN releasing reserved credits THE SYSTEM SHALL update the transaction status to "refunded" WHERE the original reservation record is preserved for audit purposes.

**CR-028**: WHEN consuming reserved credits THE SYSTEM SHALL update the transaction status to "consumed" WHERE actual video duration and provider are recorded.

**CR-029**: WHEN a reserved credit transaction is older than 24 hours and job status is not "completed" or "failed" THE SYSTEM SHALL automatically release the credits WHERE a background job processes stale reservations hourly.

**CR-030**: WHEN displaying user balance THE SYSTEM SHALL show: total credits, available credits (excluding reserved), and reserved credits WHERE the UI updates in real-time via WebSocket or polling.

### 1.5 Subscription Management - Stripe Integration

**CR-031**: WHEN a user selects a subscription tier THE SYSTEM SHALL create a Stripe Checkout session WHERE the session includes product ID, price ID, customer email, and success/cancel URLs.

**CR-032**: WHEN Stripe confirms successful subscription payment THE SYSTEM SHALL create a subscription record WHERE the record includes stripeSubscriptionId, tier, status="active", currentPeriodStart, and currentPeriodEnd.

**CR-033**: WHEN a subscription billing period renews THE SYSTEM SHALL allocate tier-appropriate credits WHERE allocation occurs within 1 hour of renewal via Stripe webhook.

**CR-034**: WHEN a user cancels a subscription THE SYSTEM SHALL set subscription status to "cancelled" WHERE credits remain available until the end of the current billing period.

**CR-035**: WHEN a subscription ends (cancelled or payment failed) THE SYSTEM SHALL expire remaining subscription credits WHERE only PAYG and bonus credits remain available.

**CR-036**: WHEN a subscription payment fails THE SYSTEM SHALL set subscription status to "past_due" WHERE Stripe retry logic applies and credits are not allocated.

**CR-037**: WHEN a user upgrades subscription tier mid-period THE SYSTEM SHALL prorate charges via Stripe WHERE remaining credits from old tier are forfeited and new tier credits are allocated immediately.

**CR-038**: WHEN a user downgrades subscription tier THE SYSTEM SHALL apply changes at next billing period WHERE current tier benefits continue until period end.

**CR-039**: WHEN storing payment methods THE SYSTEM SHALL use Stripe Customer objects WHERE card/ACH details are stored by Stripe, not in application database.

**CR-040**: WHEN processing subscription webhooks THE SYSTEM SHALL verify Stripe signature WHERE webhook_secret is used to validate authenticity before processing events.

### 1.6 Payment Processing

**CR-041**: WHEN processing PAYG credit purchases THE SYSTEM SHALL use Stripe Checkout WHERE payment methods accepted are credit/debit cards and ACH bank transfers.

**CR-042**: WHEN PAYG payment succeeds THE SYSTEM SHALL allocate credits immediately WHERE user can use credits within 10 seconds of payment confirmation.

**CR-043**: WHEN PAYG payment fails THE SYSTEM SHALL not allocate credits WHERE user receives error message and can retry payment.

**CR-044**: WHEN processing payments THE SYSTEM SHALL use USD currency WHERE multi-currency support is deferred to future versions.

**CR-045**: WHEN Stripe webhook delivers "checkout.session.completed" event THE SYSTEM SHALL process credit allocation or subscription creation WHERE event is idempotent based on Stripe session ID.

**CR-046**: WHEN Stripe webhook delivers "invoice.payment_succeeded" event THE SYSTEM SHALL allocate subscription credits WHERE event type is "subscription" and not initial setup.

**CR-047**: WHEN Stripe webhook delivers "customer.subscription.deleted" event THE SYSTEM SHALL expire subscription credits WHERE deletion occurs immediately or at period end based on cancellation type.

**CR-048**: WHEN a payment dispute occurs THE SYSTEM SHALL freeze the user account WHERE credit usage is blocked pending dispute resolution.

**CR-049**: WHEN a payment refund is issued THE SYSTEM SHALL deduct refunded credits from user balance WHERE negative balance results in account restriction.

### 1.7 Migration - Hybrid Period (60 Days)

**CR-050**: WHEN the migration begins THE SYSTEM SHALL enable a "hybrid mode" feature flag WHERE both API key and platform credit modes are supported.

**CR-051**: WHEN a user with existing API keys logs in during hybrid period THE SYSTEM SHALL display a migration banner WHERE message explains new credit system and offers 5 free minutes trial.

**CR-052**: WHEN displaying video generation options during hybrid period THE SYSTEM SHALL show radio buttons: "Use my API key" or "Use platform credits" WHERE default selection is based on user's current configuration.

**CR-053**: WHEN a user generates video with "Use my API key" option THE SYSTEM SHALL use existing API key flow WHERE no credits are consumed.

**CR-054**: WHEN a user generates video with "Use platform credits" option THE SYSTEM SHALL use credit-based flow WHERE credits are reserved, consumed, or refunded as specified.

**CR-055**: WHEN a user accepts migration offer THE SYSTEM SHALL grant 5 bonus credits (5 minutes) WHERE credits are marked as "migration_bonus" and expire 90 days after grant.

**CR-056**: WHEN hybrid period reaches 30 days remaining THE SYSTEM SHALL increase banner prominence and send email notification WHERE users are reminded of upcoming API key deprecation.

**CR-057**: WHEN hybrid period reaches 7 days remaining THE SYSTEM SHALL display dismissible modal on login WHERE users must acknowledge migration to platform credits.

**CR-058**: WHEN hybrid period ends (day 61) THE SYSTEM SHALL disable API key video generation WHERE all requests must use platform credits and API key option is removed from UI.

**CR-059**: WHEN hybrid period ends THE SYSTEM SHALL send final email notification WHERE users are informed API keys are no longer accepted and are directed to purchase credits or subscribe.

**CR-060**: WHEN a user attempts API key video generation after hybrid period THE SYSTEM SHALL return error "API_KEY_DEPRECATED" WHERE error message directs to subscription or PAYG purchase page.

### 1.8 Admin Controls - Credit Management

**CR-061**: WHEN an admin grants manual credits THE SYSTEM SHALL create a credit transaction WHERE type="admin_grant", amount, reason, and adminUserId are recorded.

**CR-062**: WHEN an admin deducts credits THE SYSTEM SHALL create a negative credit transaction WHERE type="admin_adjustment", amount (negative), reason, and adminUserId are recorded.

**CR-063**: WHEN an admin refunds credits for support issue THE SYSTEM SHALL identify the original transaction and create offsetting refund WHERE original transaction ID is referenced.

**CR-064**: WHEN an admin views user credit history THE SYSTEM SHALL display all transactions WHERE columns include date, type, amount, balance_after, job_id (if applicable), reason, and admin_user.

**CR-065**: WHEN an admin searches credit transactions THE SYSTEM SHALL support filters: date range, transaction type, user email, amount range WHERE results are paginated at 50 per page.

**CR-066**: WHEN an admin grants credits THE SYSTEM SHALL require two-factor authentication WHERE sensitive operations have additional security verification.

**CR-067**: WHEN admin credit operations occur THE SYSTEM SHALL log to audit trail WHERE immutable records include timestamp, admin user, action, affected user, amount, reason, and IP address.

**CR-068**: WHEN setting custom enterprise pricing THE SYSTEM SHALL create override record WHERE user_id, custom_credit_rate, and effective_date are stored (deferred to future version).

### 1.9 Analytics & Reporting

**CR-069**: WHEN calculating daily credit consumption THE SYSTEM SHALL aggregate consumed transactions by date WHERE metrics include total_credits, unique_users, total_minutes, sora_minutes, and veo_minutes.

**CR-070**: WHEN calculating Monthly Recurring Revenue (MRR) THE SYSTEM SHALL sum active subscriptions WHERE MRR = count(active_starter) * 29 + count(active_pro) * 99 + count(active_enterprise) * 299.

**CR-071**: WHEN calculating PAYG revenue THE SYSTEM SHALL sum completed PAYG purchases WHERE revenue is grouped by day, week, and month.

**CR-072**: WHEN calculating provider usage THE SYSTEM SHALL aggregate by provider WHERE metrics show Sora vs Veo usage percentage, cost breakdown, and average duration.

**CR-073**: WHEN calculating credit redemption rate THE SYSTEM SHALL compute (consumed_credits / allocated_credits) * 100 WHERE calculation is per billing period for subscription credits.

**CR-074**: WHEN calculating platform margin THE SYSTEM SHALL compute (platform_revenue - provider_costs) / platform_revenue * 100 WHERE provider costs use actual API costs and platform revenue uses credit pricing.

**CR-075**: WHEN displaying analytics dashboard THE SYSTEM SHALL refresh metrics every 5 minutes WHERE data latency is acceptable up to 5 minutes.

**CR-076**: WHEN exporting analytics data THE SYSTEM SHALL generate CSV reports WHERE admin can select date range and metrics to include.

**CR-077**: WHEN tracking credit expiration THE SYSTEM SHALL calculate expiring credits in next 7 days, 14 days, and 30 days WHERE reports help predict revenue impact.

---

## 2. NON-FUNCTIONAL REQUIREMENTS

### 2.1 Performance

**NFR-001**: WHEN checking credit balance THE SYSTEM SHALL respond within 200ms WHERE database query uses indexed lookups on userId and status.

**NFR-002**: WHEN reserving credits THE SYSTEM SHALL complete atomic transaction within 500ms WHERE database supports row-level locking.

**NFR-003**: WHEN processing Stripe webhooks THE SYSTEM SHALL respond with 200 OK within 10 seconds WHERE processing is asynchronous if needed.

**NFR-004**: WHEN a user views credit history THE SYSTEM SHALL load first page within 1 second WHERE pagination and indexing optimize large transaction sets.

**NFR-005**: WHEN calculating analytics THE SYSTEM SHALL use materialized views or cached aggregates WHERE daily metrics are pre-computed.

### 2.2 Security

**NFR-006**: WHEN storing Stripe webhook secrets THE SYSTEM SHALL use environment variables WHERE secrets are never committed to version control.

**NFR-007**: WHEN transmitting payment data THE SYSTEM SHALL use HTTPS/TLS 1.2+ WHERE all Stripe API calls are encrypted.

**NFR-008**: WHEN accessing admin credit operations THE SYSTEM SHALL require role="admin" WHERE authorization check occurs before any operation.

**NFR-009**: WHEN logging credit transactions THE SYSTEM SHALL not log Stripe API keys or payment method details WHERE only transaction IDs are recorded.

**NFR-010**: WHEN a user views their credit balance THE SYSTEM SHALL only show their own data WHERE userId from authenticated session is enforced.

### 2.3 Reliability

**NFR-011**: WHEN credit reservation fails due to database error THE SYSTEM SHALL rollback transaction WHERE user is not charged and error is logged.

**NFR-012**: WHEN Stripe webhook delivery fails THE SYSTEM SHALL retry with exponential backoff WHERE Stripe retries for up to 3 days.

**NFR-013**: WHEN webhook processing fails THE SYSTEM SHALL log error and alert on-call engineer WHERE critical webhooks (payment_succeeded, subscription_created) trigger PagerDuty.

**NFR-014**: WHEN credit consumption occurs THE SYSTEM SHALL ensure idempotency WHERE duplicate consumption requests (same jobId) are rejected.

**NFR-015**: WHEN database connection fails THE SYSTEM SHALL gracefully degrade WHERE balance checks return cached values with staleness warning.

### 2.4 Scalability

**NFR-016**: WHEN concurrent users reach 10,000 THE SYSTEM SHALL maintain performance WHERE database connection pooling and read replicas are utilized.

**NFR-017**: WHEN transaction volume exceeds 100,000/day THE SYSTEM SHALL partition credit_transactions table WHERE partitioning is by month or userId hash.

**NFR-018**: WHEN webhook volume exceeds 1,000/minute THE SYSTEM SHALL queue webhooks for processing WHERE queue workers scale horizontally.

### 2.5 Observability

**NFR-019**: WHEN credit operations occur THE SYSTEM SHALL emit metrics to monitoring system WHERE metrics include credit_reserved, credit_consumed, credit_refunded, and balance_checked.

**NFR-020**: WHEN errors occur THE SYSTEM SHALL log structured errors WHERE logs include userId, jobId, operation, error_code, and stack trace.

**NFR-021**: WHEN webhook processing occurs THE SYSTEM SHALL log webhook type, status, processing duration WHERE logs support debugging webhook issues.

---

## 3. DATABASE SCHEMA CHANGES

### 3.1 Prisma Schema

```prisma
// ============================================
// Credit System Models
// ============================================

model User {
  id            String    @id @default(uuid())
  name          String?
  email         String    @unique
  emailVerified DateTime?
  image         String?
  password      String?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  // New fields for credit system
  role          String    @default("user") // 'user' | 'admin'
  accountStatus String    @default("active") // 'active' | 'suspended' | 'past_due'

  accounts            Account[]
  sessions            Session[]
  storyboards         Storyboard[]
  apiKeys             UserApiKey[]
  videoJobs           VideoJob[]
  subscription        Subscription?
  creditTransactions  CreditTransaction[]
  creditBalance       CreditBalance?

  @@map("users")
}

model Subscription {
  id                    String    @id @default(uuid())
  userId                String    @unique
  tier                  String    // 'free' | 'starter' | 'pro' | 'enterprise'
  status                String    // 'active' | 'cancelled' | 'past_due' | 'incomplete'
  stripeCustomerId      String    @unique
  stripeSubscriptionId  String?   @unique
  stripePriceId         String?
  currentPeriodStart    DateTime?
  currentPeriodEnd      DateTime?
  cancelAtPeriodEnd     Boolean   @default(false)
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([stripeCustomerId])
  @@index([stripeSubscriptionId])
  @@index([status])
  @@map("subscriptions")
}

model CreditBalance {
  id                    String    @id @default(uuid())
  userId                String    @unique
  availableCredits      Decimal   @default(0) @db.Decimal(10, 2)
  reservedCredits       Decimal   @default(0) @db.Decimal(10, 2)
  lifetimeCreditsUsed   Decimal   @default(0) @db.Decimal(10, 2)
  updatedAt             DateTime  @updatedAt

  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("credit_balances")
}

model CreditTransaction {
  id                String    @id @default(uuid())
  userId            String
  amount            Decimal   @db.Decimal(10, 2) // Positive for allocation, negative for consumption
  type              String    // 'subscription_allocation' | 'payg_purchase' | 'bonus_grant' | 'video_consumption' | 'video_refund' | 'admin_grant' | 'admin_adjustment' | 'expiration'
  status            String    // 'reserved' | 'consumed' | 'refunded' | 'expired'
  balanceAfter      Decimal   @db.Decimal(10, 2)

  // Reference fields
  videoJobId        String?   // For video consumption/refund
  subscriptionId    String?   // For subscription allocations
  stripePaymentId   String?   // For PAYG purchases
  adminUserId       String?   // For admin operations

  // Metadata
  reason            String?   @db.Text
  expiresAt         DateTime? // For subscription credits
  metadata          Json?     // Additional context (provider, duration, etc.)

  createdAt         DateTime  @default(now())

  user              User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([videoJobId])
  @@index([type])
  @@index([status])
  @@index([createdAt])
  @@index([expiresAt])
  @@map("credit_transactions")
}

model PaymentTransaction {
  id                    String    @id @default(uuid())
  userId                String
  amount                Decimal   @db.Decimal(10, 2) // USD amount
  credits               Decimal   @db.Decimal(10, 2) // Credits purchased
  type                  String    // 'payg_purchase' | 'subscription_payment' | 'refund'
  status                String    // 'pending' | 'completed' | 'failed' | 'refunded'

  // Stripe references
  stripePaymentIntentId String?   @unique
  stripeInvoiceId       String?   @unique
  stripeChargeId        String?

  metadata              Json?
  createdAt             DateTime  @default(now())
  completedAt           DateTime?

  @@index([userId])
  @@index([stripePaymentIntentId])
  @@index([status])
  @@index([createdAt])
  @@map("payment_transactions")
}

model StripeWebhookEvent {
  id                String    @id @default(uuid())
  stripeEventId     String    @unique
  type              String    // Stripe event type
  data              Json      // Full webhook payload
  processed         Boolean   @default(false)
  processingError   String?   @db.Text
  createdAt         DateTime  @default(now())
  processedAt       DateTime?

  @@index([stripeEventId])
  @@index([type])
  @@index([processed])
  @@index([createdAt])
  @@map("stripe_webhook_events")
}

model MigrationStatus {
  id                String    @id @default(uuid())
  userId            String    @unique
  hasAcceptedMigration Boolean @default(false)
  bonusCreditsGranted Boolean @default(false)
  preferredMode     String    @default("api_key") // 'api_key' | 'platform_credits'
  lastNotifiedAt    DateTime?
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  @@index([userId])
  @@map("migration_status")
}

// ============================================
// Updated VideoJob Model
// ============================================

model VideoJob {
  id                String    @id @default(uuid())
  userId            String?
  storyboardId      String
  sceneId           String
  provider          String    // 'sora' | 'veo'
  status            String    // 'pending' | 'processing' | 'completed' | 'failed'
  prompt            String    @db.Text
  providerJobId     String?
  videoUrl          String?   @db.Text
  thumbnailUrl      String?   @db.Text

  // Updated cost/credit fields
  estimatedCredits  Decimal?  @db.Decimal(10, 2) // Estimated credits before job
  actualCredits     Decimal?  @db.Decimal(10, 2) // Actual credits consumed
  costUSD           Decimal?  @db.Decimal(10, 4) // Actual provider cost

  // Credit tracking
  usedApiKey        Boolean   @default(false) // True if user's API key, false if platform credits
  creditReserved    Boolean   @default(false)
  creditConsumed    Boolean   @default(false)

  errorMessage      String?   @db.Text
  createdAt         DateTime  @default(now())
  completedAt       DateTime?
  metadata          Json?

  user              User?       @relation(fields: [userId], references: [id], onDelete: SetNull)
  storyboard        Storyboard? @relation(fields: [storyboardId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([storyboardId])
  @@index([status])
  @@index([createdAt])
  @@index([usedApiKey])
  @@map("video_jobs")
}

// ============================================
// Admin Audit Log
// ============================================

model AdminAuditLog {
  id            String    @id @default(uuid())
  adminUserId   String
  action        String    // 'grant_credits' | 'adjust_credits' | 'refund_credits' | 'suspend_user' | 'update_subscription'
  targetUserId  String?
  changes       Json      // Details of what changed
  reason        String?   @db.Text
  ipAddress     String?
  createdAt     DateTime  @default(now())

  @@index([adminUserId])
  @@index([targetUserId])
  @@index([action])
  @@index([createdAt])
  @@map("admin_audit_logs")
}

// ============================================
// Analytics Aggregates
// ============================================

model DailyAnalytics {
  id                    String    @id @default(uuid())
  date                  DateTime  @db.Date

  // Credit metrics
  creditsConsumed       Decimal   @db.Decimal(12, 2)
  creditsRefunded       Decimal   @db.Decimal(12, 2)
  creditsAllocated      Decimal   @db.Decimal(12, 2)
  creditsExpired        Decimal   @db.Decimal(12, 2)

  // Revenue metrics
  paygRevenue           Decimal   @db.Decimal(12, 2)
  subscriptionRevenue   Decimal   @db.Decimal(12, 2)

  // Usage metrics
  totalVideosGenerated  Int
  soraMinutes           Decimal   @db.Decimal(12, 2)
  veoMinutes            Decimal   @db.Decimal(12, 2)
  uniqueUsers           Int

  // Provider costs
  soraCost              Decimal   @db.Decimal(12, 4)
  veoCost               Decimal   @db.Decimal(12, 4)

  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  @@unique([date])
  @@index([date])
  @@map("daily_analytics")
}
```

---

## 4. API ENDPOINTS

### 4.1 Credit Management Endpoints

```typescript
POST   /api/credits/balance       // Get user's credit balance
GET    /api/credits/transactions  // Get credit transaction history
POST   /api/credits/reserve       // Reserve credits for video job
POST   /api/credits/release       // Release reserved credits
POST   /api/credits/consume       // Consume reserved credits
```

### 4.2 Subscription Endpoints

```typescript
POST   /api/subscriptions/checkout       // Create Stripe Checkout for subscription
POST   /api/subscriptions/portal         // Create Stripe Customer Portal session
GET    /api/subscriptions/current        // Get current subscription
POST   /api/subscriptions/cancel         // Cancel subscription
POST   /api/subscriptions/upgrade        // Upgrade subscription tier
```

### 4.3 Payment Endpoints

```typescript
POST   /api/payments/payg/checkout   // Create Stripe Checkout for PAYG credits
GET    /api/payments/history         // Get payment transaction history
POST   /api/webhooks/stripe          // Stripe webhook handler
```

### 4.4 Admin Endpoints

```typescript
GET    /api/admin/credits/users         // List users with credit balances
POST   /api/admin/credits/grant         // Grant credits to user
POST   /api/admin/credits/adjust        // Adjust user credits
POST   /api/admin/credits/refund        // Refund credits for support issue
GET    /api/admin/credits/transactions  // Search all credit transactions
GET    /api/admin/analytics             // View analytics dashboard
GET    /api/admin/audit-log             // View audit log
```

### 4.5 Migration Endpoints

```typescript
GET    /api/migration/status        // Get user's migration status
POST   /api/migration/accept        // Accept migration and get bonus
POST   /api/migration/grant-bonus   // Internal: grant migration bonus
GET    /api/migration/config        // Get hybrid period config
```

### 4.6 Updated Endpoints

```typescript
POST   /api/video/generate          // Updated to support credit mode
GET    /api/video/status/:jobId     // Updated to show credit info
```

---

## 5. USER FLOWS

### 5.1 New User Registration Flow

1. User registers account
2. System creates User record with role="user", accountStatus="active"
3. System creates CreditBalance with 5.0 availableCredits
4. System creates CreditTransaction: type="bonus_grant", amount=5.0, reason="Welcome bonus"
5. System displays "Welcome! You have 5 free credits (5 minutes of video)" message
6. User can immediately generate videos using credits

### 5.2 Subscription Purchase Flow

1. User clicks "Subscribe" button, selects tier (Starter/Pro/Enterprise)
2. Frontend calls `POST /api/subscriptions/checkout` with tier
3. Backend creates Stripe Checkout Session
4. User redirected to Stripe Checkout page
5. User enters payment details (card or ACH)
6. Stripe processes payment
7. Stripe redirects to success URL
8. Stripe webhook fires `checkout.session.completed`
9. Backend processes webhook:
   - Creates Subscription record
   - Creates CreditTransaction for tier allocation
   - Updates CreditBalance
10. User redirected to dashboard with "Subscription active! X credits added" message

### 5.3 Video Generation Flow (Credit Mode)

1. User selects scene, clicks "Generate Video"
2. Frontend calls `POST /api/video/generate` with sceneId, provider
3. Backend calculates required credits: `ceiling(duration_seconds / 60)`
4. Backend checks available balance:
   - If insufficient: return 402 error "INSUFFICIENT_CREDITS"
   - If sufficient: proceed
5. Backend reserves credits:
   - Create CreditTransaction: status="reserved", amount=credits
   - Decrement availableCredits, increment reservedCredits
6. Backend creates VideoJob with creditReserved=true
7. Backend queues job with BullMQ
8. Worker processes job:
   - If success: call `POST /api/credits/consume` with jobId
   - If failure: call `POST /api/credits/release` with jobId
9. Credit consumption/release:
   - Update CreditTransaction status to "consumed" or "refunded"
   - Update CreditBalance accordingly
   - Update VideoJob creditConsumed flag
10. Frontend polls job status, displays credit balance update

### 5.4 PAYG Credit Purchase Flow

1. User clicks "Buy Credits" button
2. Frontend displays credit packages (10, 50, 100, 500) with discounts
3. User selects package
4. Frontend calls `POST /api/payments/payg/checkout` with package
5. Backend creates Stripe Checkout Session
6. User completes payment
7. Stripe webhook fires `checkout.session.completed`
8. Backend processes webhook:
   - Creates PaymentTransaction
   - Creates CreditTransaction: type="payg_purchase"
   - Updates CreditBalance
9. User redirected with "X credits added to your account" message

### 5.5 Migration Acceptance Flow (Hybrid Period)

1. Existing user logs in during hybrid period
2. System checks MigrationStatus: hasAcceptedMigration=false
3. System displays migration banner with "Try 5 free minutes" CTA
4. User clicks "Try Platform Credits"
5. Frontend calls `POST /api/migration/accept`
6. Backend:
   - Creates MigrationStatus or updates hasAcceptedMigration=true
   - Grants 5 bonus credits if bonusCreditsGranted=false
   - Creates CreditTransaction: type="bonus_grant", reason="Migration bonus"
7. User sees "5 credits added! Now you can generate with platform credits" message
8. Video generation form shows both options until hybrid period ends

### 5.6 Credit Expiration Flow (Background Job)

1. Cron job runs daily at 00:00 UTC
2. Query CreditTransactions where:
   - expiresAt < NOW()
   - status != "expired"
   - amount > 0 (allocation, not consumption)
3. For each expiring transaction:
   - Calculate unexpired amount (original - consumed)
   - Create offsetting CreditTransaction: type="expiration", amount=negative
   - Update original transaction status="expired"
   - Update CreditBalance
4. Send email notification if user lost >10 credits

### 5.7 Admin Credit Grant Flow

1. Admin searches user by email
2. Admin clicks "Grant Credits"
3. Admin enters amount, reason, requires 2FA
4. Frontend calls `POST /api/admin/credits/grant`
5. Backend:
   - Verifies admin role and 2FA
   - Creates CreditTransaction: type="admin_grant", adminUserId
   - Updates CreditBalance
   - Creates AdminAuditLog
6. Admin sees confirmation message
7. User receives email notification

---

## 6. MIGRATION PLAN

### Phase 0: Preparation (Week 1-2)
- Database schema design finalized
- Stripe account setup, products/prices configured
- Security audit of payment flow
- Database migration scripts written and tested on staging

### Phase 1: Foundation (Week 3-4)
- Implement Subscription, CreditBalance, CreditTransaction models
- Implement Stripe webhook handlers with idempotency
- Implement credit reservation/consumption logic
- Write integration tests for credit operations

### Phase 2: Subscription System (Week 5-6)
- Build subscription checkout endpoints
- Build subscription portal (Stripe Customer Portal)
- Build subscription webhook processing
- Test subscription flows end-to-end

### Phase 3: PAYG System (Week 7)
- Build PAYG checkout endpoints
- Build PAYG credit packages UI

### Phase 4: Video Generation Integration (Week 8-9)
- Update VideoJob model with credit fields
- Modify video generation endpoint to support credit mode
- Update worker to consume/release credits
- Build balance display UI components

### Phase 5: Migration UI (Week 10)
- Build migration banner and modal
- Build hybrid mode toggle (API key vs credits)

### Phase 6: Admin Tools (Week 11)
- Build admin credit management endpoints
- Build admin analytics dashboard

### Phase 7: Testing & QA (Week 12)
- End-to-end testing of all flows
- Load testing of credit reservation under concurrency

### Phase 8: Beta Launch (Week 13)
- Deploy to production with hybrid mode enabled
- Monitor for issues, fix bugs, collect user feedback

### Phase 9: Hybrid Period (Day 1-60 of Beta)
- Day 1: Send email announcement of credit system
- Day 30: Send reminder email (30 days until API key deprecation)
- Day 53: Display modal on login (7 days warning)
- Day 60: End hybrid period, disable API key mode

### Phase 10: Post-Migration (Day 61+)
- Remove API key UI elements
- Monitor analytics, optimize pricing, plan enterprise features

---

## 7. SECURITY CONSIDERATIONS

### 7.1 Payment Security

- Store Stripe API keys in environment variables
- Verify Stripe webhook signatures
- Use Stripe Customer objects for payment methods
- Never store full card numbers
- Redact sensitive fields in logs

### 7.2 Credit Security

- Use database transactions with row-level locking
- Enforce non-negative balance constraints
- Prevent duplicate consumption with jobId uniqueness
- Authenticate users before showing balance
- Require admin role for credit grants

### 7.3 Data Protection

- Comply with GDPR/CCPA
- Use HTTPS/TLS 1.2+
- Exclude PII from logs

### 7.4 Rate Limiting

- 100 balance checks per minute per user
- 1000 webhook requests per minute globally
- 10 PAYG purchases per hour per user

### 7.5 Fraud Prevention

- Flag >100 credits consumed in 1 hour
- Freeze accounts on payment disputes
- Deduct credits on refunds

---

## 8. OPEN QUESTIONS

### 8.1 Credit Granularity
**Question:** Should very short videos (e.g., 5 seconds) consume 1 full credit, or should there be a different pricing model?

**Recommendation:** Implement a minimum charge of 0.5 credits (30 seconds) to prevent abuse while being fair to users. Videos 1-30 seconds = 0.5 credits, 31-60 seconds = 1.0 credit.

### 8.2 Subscription Credit Rollover
**Question:** Hard cutoff at billing period end, or grace period?

**Recommendation:** No rollover to maintain revenue predictability, but add a 24-hour grace period where expired credits can still be used. This reduces support burden from users who "just missed" the deadline.

### 8.3 PAYG Credit Consumption Priority
**Question:** Should users control which credits are consumed first?

**Recommendation:** Platform-controlled priority is simpler. Advanced users might want control later, but defer this to v2.

### 8.4 Failed Job Refund Timing
**Question:** Instant refund or batched?

**Recommendation:** Instant automatic refund for obvious failures (API errors, validation errors). Manual review for ambiguous failures (partial generation, quality issues) to prevent abuse.

### 8.5 Enterprise Custom Pricing
**Question:** Build schema support now or defer completely?

**Recommendation:** Add schema fields now (marked as future) but don't build UI. This makes future implementation easier without current complexity.

### 8.6 Multi-Currency Support
**Question:** Schema design to support future currencies?

**Recommendation:** Keep strictly USD for v1. When adding multi-currency, we'll need price tables per currency anyway, so no schema changes needed now.

### 8.7 Credit Gifting
**Question:** Allow users to transfer credits?

**Recommendation:** No. High fraud risk, complex tax implications, and potential for credit resale market. Revisit only if strong user demand.

### 8.8 API Key Storage Post-Migration
**Question:** Delete API keys after day 60 or keep inactive?

**Recommendation:** Keep API keys but mark as inactive. This allows potential future "BYO API key" enterprise feature and provides data for migration analysis.

### 8.9 Webhook Retry Handling
**Question:** Rely on Stripe retry or build reconciliation?

**Recommendation:** Rely on Stripe retry (automatic for 3 days), plus build a daily reconciliation job that checks for missed webhooks by comparing Stripe API data with database records.

### 8.10 Analytics Real-Time vs Batch
**Question:** Real-time analytics or daily batch processing?

**Recommendation:** Hybrid approach: User-facing metrics (balance, recent transactions) are real-time. Admin analytics (MRR, margins, trends) are daily batch with manual refresh option for up-to-date data.

---

## Next Steps

1. Review and approve this specification
2. Answer open questions above
3. Set up Stripe account and configure products/prices
4. Begin Phase 0: Preparation
5. Create detailed implementation tickets for development team

**Estimated Timeline:** 13 weeks (3 months) from kickoff to end of hybrid period
**Team Required:** 2 full-stack developers, 1 QA engineer, 1 designer
**Budget:** Stripe fees (2.9% + 30¢ per transaction), infrastructure costs for increased database load
