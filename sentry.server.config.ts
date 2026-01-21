/**
 * Sentry Server Configuration
 *
 * Handles error tracking for server-side (Node.js) errors.
 */

import * as Sentry from '@sentry/nextjs';

const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn: SENTRY_DSN,

  // Adjust this value in production
  tracesSampleRate: 0.1,

  // Enable debug in development
  debug: process.env.NODE_ENV === 'development',

  // Filter out sensitive data
  beforeSend(event, hint) {
    // Don't send events in development unless explicitly enabled
    if (process.env.NODE_ENV === 'development' && !process.env.SENTRY_ENABLED) {
      return null;
    }

    // Remove sensitive data from event
    if (event.request?.headers) {
      delete event.request.headers['authorization'];
      delete event.request.headers['cookie'];
    }

    // Remove environment variables that might contain secrets
    if (event.contexts?.runtime?.env) {
      const env = event.contexts.runtime.env as Record<string, unknown>;
      Object.keys(env).forEach((key) => {
        if (
          key.includes('SECRET') ||
          key.includes('KEY') ||
          key.includes('TOKEN') ||
          key.includes('PASSWORD')
        ) {
          delete env[key];
        }
      });
    }

    return event;
  },

  environment: process.env.NODE_ENV || 'development',

  // Set release version from package.json
  release: process.env.npm_package_version,
});
