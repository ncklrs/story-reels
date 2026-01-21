/**
 * Structured Logging Service
 *
 * Provides structured logging for job queues and application events.
 * Integrates with Sentry for error tracking.
 */

import * as Sentry from '@sentry/nextjs';

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export interface LogContext {
  jobId?: string;
  userId?: string;
  storyboardId?: string;
  campaignId?: string;
  provider?: string;
  duration?: number;
  [key: string]: unknown;
}

export interface LogEntry {
  level: LogLevel;
  message: string;
  context?: LogContext;
  timestamp: string;
  error?: Error;
}

class Logger {
  private minLevel: LogLevel;

  constructor() {
    const configuredLevel = process.env.LOG_LEVEL?.toLowerCase() || 'info';
    this.minLevel = this.parseLogLevel(configuredLevel);
  }

  private parseLogLevel(level: string): LogLevel {
    switch (level) {
      case 'debug':
        return LogLevel.DEBUG;
      case 'info':
        return LogLevel.INFO;
      case 'warn':
        return LogLevel.WARN;
      case 'error':
        return LogLevel.ERROR;
      default:
        return LogLevel.INFO;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];
    const minLevelIndex = levels.indexOf(this.minLevel);
    const currentLevelIndex = levels.indexOf(level);
    return currentLevelIndex >= minLevelIndex;
  }

  private formatLog(entry: LogEntry): string {
    const { level, message, context, timestamp, error } = entry;

    const logData: any = {
      level,
      message,
      timestamp,
      ...context,
    };

    if (error) {
      logData.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }

    return JSON.stringify(logData);
  }

  private log(level: LogLevel, message: string, context?: LogContext, error?: Error) {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      context,
      timestamp: new Date().toISOString(),
      error,
    };

    const formattedLog = this.formatLog(entry);

    // Console output
    switch (level) {
      case LogLevel.DEBUG:
        console.debug(formattedLog);
        break;
      case LogLevel.INFO:
        console.info(formattedLog);
        break;
      case LogLevel.WARN:
        console.warn(formattedLog);
        break;
      case LogLevel.ERROR:
        console.error(formattedLog);
        break;
    }

    // Send errors to Sentry
    if (level === LogLevel.ERROR && error) {
      Sentry.captureException(error, {
        level: 'error',
        tags: {
          jobId: context?.jobId,
          userId: context?.userId,
          provider: context?.provider,
        },
        contexts: {
          job: context,
        },
      });
    }
  }

  debug(message: string, context?: LogContext) {
    this.log(LogLevel.DEBUG, message, context);
  }

  info(message: string, context?: LogContext) {
    this.log(LogLevel.INFO, message, context);
  }

  warn(message: string, context?: LogContext, error?: Error) {
    this.log(LogLevel.WARN, message, context, error);
  }

  error(message: string, context?: LogContext, error?: Error) {
    this.log(LogLevel.ERROR, message, context, error);
  }

  /**
   * Log video job start
   */
  jobStarted(jobId: string, provider: string, userId?: string) {
    this.info('Video generation job started', {
      jobId,
      provider,
      userId,
      event: 'job_started',
    });
  }

  /**
   * Log video job completion
   */
  jobCompleted(jobId: string, provider: string, duration: number, userId?: string) {
    this.info('Video generation job completed', {
      jobId,
      provider,
      userId,
      duration,
      event: 'job_completed',
    });
  }

  /**
   * Log video job failure
   */
  jobFailed(jobId: string, provider: string, error: Error, userId?: string) {
    this.error('Video generation job failed', {
      jobId,
      provider,
      userId,
      event: 'job_failed',
    }, error);
  }

  /**
   * Log render job start
   */
  renderStarted(campaignId: string, productVideoId: string, userId?: string) {
    this.info('Remotion render job started', {
      campaignId,
      productVideoId,
      userId,
      event: 'render_started',
    });
  }

  /**
   * Log render job completion
   */
  renderCompleted(campaignId: string, productVideoId: string, duration: number, userId?: string) {
    this.info('Remotion render job completed', {
      campaignId,
      productVideoId,
      userId,
      duration,
      event: 'render_completed',
    });
  }

  /**
   * Log render job failure with categorization
   */
  renderFailed(
    campaignId: string,
    productVideoId: string,
    error: Error,
    category: 'timeout' | 'memory' | 'network' | 'unknown',
    userId?: string
  ) {
    this.error('Remotion render job failed', {
      campaignId,
      productVideoId,
      userId,
      failureCategory: category,
      event: 'render_failed',
    }, error);

    // Send to Sentry with category
    Sentry.captureException(error, {
      level: 'error',
      tags: {
        campaignId,
        productVideoId,
        userId,
        failureCategory: category,
      },
    });
  }
}

// Export singleton instance
export const logger = new Logger();
