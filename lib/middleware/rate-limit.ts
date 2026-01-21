/**
 * Rate Limiting Middleware
 *
 * Implements rate limiting for API endpoints using Upstash Redis.
 * Protects against abuse and ensures fair resource usage.
 */

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextRequest, NextResponse } from 'next/server';

// Initialize Upstash Redis client
const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null;

/**
 * Rate limiter configurations
 */
export const rateLimiters = {
  /**
   * Public API endpoints - 10 requests per 10 seconds
   */
  public: redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, '10 s'),
        analytics: true,
        prefix: 'ratelimit:public',
      })
    : null,

  /**
   * Authenticated users - 60 requests per minute
   */
  authenticated: redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(60, '1 m'),
        analytics: true,
        prefix: 'ratelimit:auth',
      })
    : null,

  /**
   * Video generation - 5 requests per minute (heavy operation)
   */
  videoGeneration: redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, '1 m'),
        analytics: true,
        prefix: 'ratelimit:video',
      })
    : null,

  /**
   * File uploads - 10 requests per minute
   */
  uploads: redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, '1 m'),
        analytics: true,
        prefix: 'ratelimit:upload',
      })
    : null,

  /**
   * Admin endpoints - 100 requests per minute
   */
  admin: redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(100, '1 m'),
        analytics: true,
        prefix: 'ratelimit:admin',
      })
    : null,
};

/**
 * Rate limit result
 */
interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  pending: Promise<unknown>;
}

/**
 * Apply rate limiting to a request
 */
export async function rateLimit(
  request: NextRequest,
  limiterType: keyof typeof rateLimiters = 'public',
  identifier?: string
): Promise<RateLimitResult | null> {
  const limiter = rateLimiters[limiterType];

  // If rate limiting is not configured, allow request
  if (!limiter) {
    console.warn('[RateLimit] Upstash Redis not configured - rate limiting disabled');
    return null;
  }

  // Get identifier (IP address, user ID, or custom)
  const id =
    identifier ||
    request.headers.get('x-forwarded-for')?.split(',')[0] ||
    request.headers.get('x-real-ip') ||
    'anonymous';

  // Apply rate limit
  const result = await limiter.limit(id);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
    pending: result.pending,
  };
}

/**
 * Middleware wrapper for rate limiting
 *
 * Usage in API route:
 * ```ts
 * import { withRateLimit } from '@/lib/middleware/rate-limit';
 *
 * export const GET = withRateLimit('public', async (request) => {
 *   return NextResponse.json({ data: 'Hello' });
 * });
 * ```
 */
export function withRateLimit(
  limiterType: keyof typeof rateLimiters,
  handler: (request: NextRequest) => Promise<NextResponse>,
  getIdentifier?: (request: NextRequest) => string
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const identifier = getIdentifier ? getIdentifier(request) : undefined;
    const result = await rateLimit(request, limiterType, identifier);

    if (result && !result.success) {
      const resetDate = new Date(result.reset);
      const retryAfter = Math.ceil((result.reset - Date.now()) / 1000);

      return NextResponse.json(
        {
          error: 'Too many requests',
          message: `Rate limit exceeded. Try again in ${retryAfter} seconds.`,
          limit: result.limit,
          remaining: 0,
          reset: resetDate.toISOString(),
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': result.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': result.reset.toString(),
            'Retry-After': retryAfter.toString(),
          },
        }
      );
    }

    // Execute handler
    const response = await handler(request);

    // Add rate limit headers to response
    if (result) {
      response.headers.set('X-RateLimit-Limit', result.limit.toString());
      response.headers.set('X-RateLimit-Remaining', result.remaining.toString());
      response.headers.set('X-RateLimit-Reset', result.reset.toString());
    }

    return response;
  };
}

/**
 * Manual rate limit check (doesn't return response)
 */
export async function checkRateLimit(
  request: NextRequest,
  limiterType: keyof typeof rateLimiters = 'public',
  identifier?: string
): Promise<{ allowed: boolean; headers: Record<string, string> }> {
  const result = await rateLimit(request, limiterType, identifier);

  if (!result) {
    return { allowed: true, headers: {} };
  }

  const retryAfter = Math.ceil((result.reset - Date.now()) / 1000);

  return {
    allowed: result.success,
    headers: {
      'X-RateLimit-Limit': result.limit.toString(),
      'X-RateLimit-Remaining': result.remaining.toString(),
      'X-RateLimit-Reset': result.reset.toString(),
      ...(result.success ? {} : { 'Retry-After': retryAfter.toString() }),
    },
  };
}
