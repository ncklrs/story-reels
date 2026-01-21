/**
 * Shopify Session Token Authentication Middleware
 *
 * For embedded Shopify apps using App Bridge 4.x, session tokens are used
 * to authenticate requests from the Shopify admin iframe.
 *
 * Session tokens are JWTs signed by Shopify containing:
 * - iss: Shopify domain (shop URL)
 * - dest: Shopify domain
 * - aud: Your app's API key
 * - sub: Merchant user ID
 * - exp: Expiration timestamp
 * - nbf: Not before timestamp
 * - iat: Issued at timestamp
 * - jti: JWT ID
 * - sid: Session ID
 *
 * Reference: https://shopify.dev/docs/apps/build/authentication-authorization/session-tokens
 */

import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET;
const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY;

interface SessionTokenPayload {
  iss: string; // Shop domain
  dest: string; // Shop domain
  aud: string; // API key
  sub: string; // User ID
  exp: number; // Expiration timestamp
  nbf: number; // Not before timestamp
  iat: number; // Issued at timestamp
  jti: string; // JWT ID
  sid: string; // Session ID
}

interface ShopifySessionData {
  shop: string;
  userId: string;
  sessionId: string;
  expiresAt: number;
}

/**
 * Decode base64url encoded string (used in JWT)
 */
function base64urlDecode(str: string): string {
  // Replace URL-safe characters and add padding
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const paddedBase64 = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  return Buffer.from(paddedBase64, 'base64').toString('utf8');
}

/**
 * Verify JWT signature using HMAC SHA256
 */
function verifySignature(token: string, secret: string): boolean {
  const [headerB64, payloadB64, signatureB64] = token.split('.');

  if (!headerB64 || !payloadB64 || !signatureB64) {
    return false;
  }

  // Create signature from header and payload
  const data = `${headerB64}.${payloadB64}`;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64url');

  // Compare signatures (constant-time comparison to prevent timing attacks)
  return crypto.timingSafeEqual(
    Buffer.from(signatureB64),
    Buffer.from(expectedSignature)
  );
}

/**
 * Parse and validate Shopify session token
 */
export function parseSessionToken(token: string): SessionTokenPayload | null {
  if (!SHOPIFY_API_SECRET) {
    console.error('SHOPIFY_API_SECRET not configured');
    return null;
  }

  if (!SHOPIFY_API_KEY) {
    console.error('SHOPIFY_API_KEY not configured');
    return null;
  }

  try {
    // Verify signature
    const isValid = verifySignature(token, SHOPIFY_API_SECRET);
    if (!isValid) {
      console.error('Invalid session token signature');
      return null;
    }

    // Parse payload
    const [, payloadB64] = token.split('.');
    const payloadJson = base64urlDecode(payloadB64);
    const payload = JSON.parse(payloadJson) as SessionTokenPayload;

    // Validate audience (should match our API key)
    if (payload.aud !== SHOPIFY_API_KEY) {
      console.error('Session token audience mismatch');
      return null;
    }

    // Validate expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      console.error('Session token expired');
      return null;
    }

    // Validate not-before
    if (payload.nbf > now) {
      console.error('Session token not yet valid');
      return null;
    }

    // Validate issuer and destination are the same shop
    if (payload.iss !== payload.dest) {
      console.error('Session token issuer/destination mismatch');
      return null;
    }

    return payload;
  } catch (error) {
    console.error('Error parsing session token:', error);
    return null;
  }
}

/**
 * Extract session token from request
 *
 * Session tokens can be provided in:
 * 1. Authorization header: "Bearer <token>"
 * 2. Query parameter: ?session_token=<token>
 * 3. Request body: { session_token: "<token>" }
 */
export function extractSessionToken(request: NextRequest): string | null {
  // Check Authorization header
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Check query parameter
  const { searchParams } = new URL(request.url);
  const queryToken = searchParams.get('session_token');
  if (queryToken) {
    return queryToken;
  }

  // For POST/PUT/PATCH, check body (would need to be parsed by route handler)
  // We can't parse body here as it can only be read once
  // Route handlers should extract from body if needed

  return null;
}

/**
 * Get shop domain and session from validated token
 */
export function getSessionData(payload: SessionTokenPayload): ShopifySessionData {
  return {
    shop: payload.iss,
    userId: payload.sub,
    sessionId: payload.sid,
    expiresAt: payload.exp,
  };
}

/**
 * Middleware to validate Shopify session token
 *
 * Usage in API routes:
 * ```ts
 * import { validateShopifySessionToken } from '@/lib/middleware/shopify-session-token';
 *
 * export async function GET(request: NextRequest) {
 *   const sessionData = await validateShopifySessionToken(request);
 *   if (!sessionData) {
 *     return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
 *   }
 *
 *   // Use sessionData.shop, sessionData.userId, etc.
 * }
 * ```
 */
export async function validateShopifySessionToken(
  request: NextRequest
): Promise<ShopifySessionData | null> {
  const token = extractSessionToken(request);

  if (!token) {
    console.error('No session token provided');
    return null;
  }

  const payload = parseSessionToken(token);

  if (!payload) {
    return null;
  }

  return getSessionData(payload);
}

/**
 * Check if session token is about to expire (within 5 minutes)
 * Frontend should refresh the token if this returns true
 */
export function shouldRefreshToken(sessionData: ShopifySessionData): boolean {
  const now = Math.floor(Date.now() / 1000);
  const timeUntilExpiry = sessionData.expiresAt - now;
  const REFRESH_THRESHOLD = 5 * 60; // 5 minutes

  return timeUntilExpiry < REFRESH_THRESHOLD;
}

/**
 * Middleware wrapper that returns 401 if session token is invalid
 */
export async function requireShopifySession(
  request: NextRequest,
  handler: (sessionData: ShopifySessionData) => Promise<NextResponse>
): Promise<NextResponse> {
  const sessionData = await validateShopifySessionToken(request);

  if (!sessionData) {
    return NextResponse.json(
      {
        error: 'Unauthorized',
        message: 'Valid Shopify session token required',
      },
      { status: 401 }
    );
  }

  // Check if token is about to expire
  if (shouldRefreshToken(sessionData)) {
    // Add header to tell frontend to refresh token
    const response = await handler(sessionData);
    response.headers.set('X-Shopify-Session-Refresh', 'true');
    return response;
  }

  return handler(sessionData);
}
