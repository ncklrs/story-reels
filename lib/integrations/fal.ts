import { LtxGenerateRequest, LtxVideoResponse, LtxModel } from '../types';
import { PROVIDER_PRICING } from '../pricing';
import { VideoGenerationError, VideoErrorCode, retryWithBackoff, logError } from './errors';

/**
 * LTX-2 Video API Integration via Fal.ai
 * Documentation: https://fal.ai/models/fal-ai/ltx-video
 *
 * LTX-2 is an open-source video generation model hosted on Fal.ai.
 * This implementation includes both real API calls and mock fallback for development/testing.
 *
 * Environment variables:
 * - FAL_MOCK_MODE: Set to 'true' to use mock responses (development/testing)
 * - FAL_API_KEY: Your Fal.ai API key (required for real API calls)
 */

/**
 * API request timeout in milliseconds (60 seconds)
 * Prevents requests from hanging indefinitely
 */
const API_TIMEOUT_MS = 60000;

/**
 * Fal.ai API base URL
 */
const FAL_API_BASE = 'https://queue.fal.run';

/**
 * Fal.ai LTX model endpoint
 */
const LTX_MODEL_ENDPOINT = 'fal-ai/ltx-video';

/**
 * Mock job storage for development mode
 */
const mockLtxJobs = new Map<string, {
  id: string;
  status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  startTime: number;
  prompt: string;
  model: LtxModel;
}>();

/**
 * Cleanup old mock jobs to prevent memory leaks
 * Removes jobs older than 5 minutes
 */
function cleanupOldMockLtxJobs(): void {
  const now = Date.now();
  const maxAge = 5 * 60 * 1000; // 5 minutes
  let cleanedCount = 0;

  for (const [jobId, job] of mockLtxJobs.entries()) {
    if (now - job.startTime > maxAge) {
      mockLtxJobs.delete(jobId);
      cleanedCount++;
    }
  }

  if (cleanedCount > 0) {
    console.log('[LTX Mock] Cleaned up old jobs', {
      count: cleanedCount,
      remaining: mockLtxJobs.size
    });
  }
}

/**
 * Initialize cleanup interval for mock jobs
 * Only runs in server environment and mock mode
 */
let mockLtxCleanupInterval: NodeJS.Timeout | null = null;

function initMockLtxJobCleanup(): void {
  // Don't start cleanup if not in mock mode or in browser
  if (typeof window !== 'undefined' || !isMockMode()) {
    return;
  }

  if (mockLtxCleanupInterval) {
    return;
  }

  mockLtxCleanupInterval = setInterval(() => {
    cleanupOldMockLtxJobs();
  }, 60000); // Run every minute

  console.log('[LTX Mock] Cleanup interval initialized');
}

/**
 * Check if mock mode is enabled
 */
function isMockMode(): boolean {
  return process.env.FAL_MOCK_MODE === 'true';
}

// Auto-initialize cleanup on server startup in mock mode
if (typeof window === 'undefined' && isMockMode()) {
  initMockLtxJobCleanup();
}

/**
 * Initialize LTX video generation via Fal.ai
 */
export async function generateLtxVideo(
  apiKey: string,
  request: LtxGenerateRequest
): Promise<{ jobId: string }> {
  console.log('[LTX] Starting video generation', {
    model: request.model,
    duration: request.duration,
    aspectRatio: request.aspectRatio,
    resolution: request.resolution,
    mockMode: isMockMode()
  });

  // Use mock mode if enabled
  if (isMockMode()) {
    return mockLtxGeneration(request);
  }

  // Real API implementation with retry logic
  try {
    return await retryWithBackoff(
      async () => {
        try {
          // Fal.ai queue API endpoint
          // POST https://queue.fal.run/fal-ai/ltx-video
          const endpoint = `${FAL_API_BASE}/${LTX_MODEL_ENDPOINT}`;

          const requestBody = {
            prompt: request.prompt,
            num_inference_steps: request.model === 'ltx-video-13b' ? 50 : 30,
            seed: Math.floor(Math.random() * 2147483647),
            // Map aspect ratio and resolution to Fal.ai parameters
            aspect_ratio: request.aspectRatio,
            ...(request.duration && { duration: request.duration }),
            ...(request.imageReference && { image_url: request.imageReference })
          };

          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Authorization': `Key ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
            signal: AbortSignal.timeout(API_TIMEOUT_MS)
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw {
              response: {
                status: response.status,
                data: errorData
              },
              message: errorData.detail || errorData.error?.message || response.statusText
            };
          }

          const data = await response.json();

          // Validate response structure
          if (!data || (typeof data !== 'object')) {
            throw new Error('Invalid response format from Fal.ai API');
          }

          const jobId = data.request_id;

          if (!jobId || typeof jobId !== 'string') {
            throw new Error('No valid request_id returned from Fal.ai API');
          }

          console.log('[LTX] Video generation initiated', { jobId });

          return { jobId };
        } catch (error: any) {
          throw handleFalError(error);
        }
      },
      {
        maxRetries: 3,
        baseDelay: 1000,
        onRetry: (error, retryCount) => {
          console.warn(`[LTX] Retry attempt ${retryCount + 1} after error:`, error.message);
        }
      }
    );
  } catch (error: any) {
    if (error instanceof VideoGenerationError) {
      logError(error, { request });
      throw error;
    }
    const wrappedError = handleFalError(error);
    logError(wrappedError, { request });
    throw wrappedError;
  }
}

/**
 * Poll LTX video status via Fal.ai
 */
export async function getLtxVideoStatus(
  apiKey: string,
  jobId: string
): Promise<LtxVideoResponse> {
  console.log('[LTX] Checking video status', { jobId, mockMode: isMockMode() });

  // Use mock mode if enabled
  if (isMockMode()) {
    return mockLtxStatus(jobId);
  }

  // Real API implementation
  try {
    // Fal.ai status endpoint
    // GET https://queue.fal.run/fal-ai/ltx-video/requests/{request_id}/status
    const endpoint = `${FAL_API_BASE}/${LTX_MODEL_ENDPOINT}/requests/${jobId}/status`;

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Key ${apiKey}`,
        'Content-Type': 'application/json'
      },
      signal: AbortSignal.timeout(API_TIMEOUT_MS)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw {
        response: {
          status: response.status,
          data: errorData
        },
        message: errorData.detail || errorData.error?.message || response.statusText
      };
    }

    const data = await response.json();

    // Validate response structure
    if (!data || (typeof data !== 'object')) {
      throw new Error('Invalid response format from Fal.ai status API');
    }

    if (!data.status || typeof data.status !== 'string') {
      throw new Error('Invalid or missing status in Fal.ai API response');
    }

    // Build response
    const result: LtxVideoResponse = {
      id: jobId,
      status: mapFalStatus(data.status),
      videoUrl: data.response?.video?.url,
      thumbnailUrl: data.response?.thumbnail?.url,
      error: data.error ? {
        message: data.error.message || data.error,
        code: data.error.code
      } : undefined
    };

    console.log('[LTX] Status check result', { jobId, status: result.status });

    return result;
  } catch (error: any) {
    const wrappedError = handleFalError(error);
    logError(wrappedError, { jobId });
    throw wrappedError;
  }
}

/**
 * Calculate LTX video cost based on duration
 * Uses centralized pricing from lib/pricing.ts
 */
export function calculateLtxCost(seconds: number, model?: LtxModel): number {
  return seconds * PROVIDER_PRICING.ltx.costPerSecond;
}

/**
 * Map Fal.ai status to our internal LtxVideoResponse status
 */
function mapFalStatus(falStatus: string): LtxVideoResponse['status'] {
  const statusMap: Record<string, LtxVideoResponse['status']> = {
    'IN_QUEUE': 'IN_QUEUE',
    'IN_PROGRESS': 'IN_PROGRESS',
    'COMPLETED': 'COMPLETED',
    'FAILED': 'FAILED',
    // Handle lowercase variants
    'in_queue': 'IN_QUEUE',
    'in_progress': 'IN_PROGRESS',
    'completed': 'COMPLETED',
    'failed': 'FAILED',
    'pending': 'IN_QUEUE',
    'processing': 'IN_PROGRESS',
  };

  return statusMap[falStatus] || 'IN_QUEUE';
}

/**
 * Handle Fal.ai API errors and convert to VideoGenerationError
 */
export function handleFalError(error: any): VideoGenerationError {
  console.error('[Fal.ai Error]', error);

  // Fal.ai API error structure
  if (error?.response) {
    const status = error.response.status;
    const errorData = error.response.data;
    const errorMessage = errorData?.detail || errorData?.error?.message || error.message;

    // 401 - Invalid API Key
    if (status === 401) {
      return new VideoGenerationError(
        'Invalid Fal.ai API key. Please check your credentials.',
        VideoErrorCode.INVALID_API_KEY,
        { retryable: false, statusCode: 401, provider: 'ltx', originalError: error }
      );
    }

    // 422 - Invalid request / validation error
    if (status === 422) {
      return new VideoGenerationError(
        `Invalid request: ${errorMessage}`,
        VideoErrorCode.INVALID_REQUEST,
        { retryable: false, statusCode: 422, provider: 'ltx', originalError: error }
      );
    }

    // 429 - Rate limiting
    if (status === 429) {
      const retryAfter = error.response.headers?.['retry-after'];
      const message = retryAfter
        ? `Rate limit exceeded. Retry after ${retryAfter} seconds.`
        : 'Rate limit exceeded. Please try again later.';

      return new VideoGenerationError(
        message,
        VideoErrorCode.RATE_LIMIT_EXCEEDED,
        { retryable: true, statusCode: 429, provider: 'ltx', originalError: error }
      );
    }

    // 400 - Bad request
    if (status === 400) {
      if (errorMessage?.toLowerCase().includes('content') ||
          errorMessage?.toLowerCase().includes('safety') ||
          errorMessage?.toLowerCase().includes('nsfw')) {
        return new VideoGenerationError(
          `Content policy violation: ${errorMessage}`,
          VideoErrorCode.CONTENT_POLICY_VIOLATION,
          { retryable: false, statusCode: 400, provider: 'ltx', originalError: error }
        );
      }

      return new VideoGenerationError(
        `Invalid request: ${errorMessage}`,
        VideoErrorCode.INVALID_REQUEST,
        { retryable: false, statusCode: 400, provider: 'ltx', originalError: error }
      );
    }

    // 404 - Job not found
    if (status === 404) {
      return new VideoGenerationError(
        'Video job not found. It may have expired.',
        VideoErrorCode.JOB_NOT_FOUND,
        { retryable: false, statusCode: 404, provider: 'ltx', originalError: error }
      );
    }

    // 500+ - Server errors (retryable)
    if (status >= 500) {
      return new VideoGenerationError(
        `Fal.ai service error: ${errorMessage}`,
        status === 503 ? VideoErrorCode.SERVICE_UNAVAILABLE : VideoErrorCode.INTERNAL_SERVER_ERROR,
        { retryable: true, statusCode: status, provider: 'ltx', originalError: error }
      );
    }
  }

  // Network connection errors
  if (error?.code === 'ENOTFOUND' || error?.code === 'ECONNREFUSED') {
    return new VideoGenerationError(
      'Network error connecting to Fal.ai. Please check your internet connection.',
      VideoErrorCode.NETWORK_ERROR,
      { retryable: true, provider: 'ltx', originalError: error }
    );
  }

  // Timeout errors (including ETIMEDOUT)
  if (error?.code === 'ETIMEDOUT' || error?.message?.includes('timeout') || error?.name === 'AbortError') {
    return new VideoGenerationError(
      'Request timed out. Please try again.',
      VideoErrorCode.TIMEOUT,
      { retryable: true, provider: 'ltx', originalError: error }
    );
  }

  // Unknown error
  return new VideoGenerationError(
    `LTX video generation failed: ${error?.message || 'Unknown error'}`,
    VideoErrorCode.UNKNOWN_ERROR,
    { retryable: false, provider: 'ltx', originalError: error }
  );
}

/**
 * Validate Fal.ai API key
 */
export async function validateFalApiKey(apiKey: string): Promise<boolean> {
  // Mock mode always validates
  if (isMockMode()) {
    console.log('[LTX] Mock mode: API key validation skipped');
    return true;
  }

  try {
    // Test the API key with a simple request to list models
    const response = await fetch('https://fal.run/api/models', {
      method: 'GET',
      headers: {
        'Authorization': `Key ${apiKey}`,
      },
      signal: AbortSignal.timeout(API_TIMEOUT_MS)
    });

    const isValid = response.ok;

    if (isValid) {
      console.log('[LTX] API key validated successfully');
    } else {
      console.error('[LTX] API key validation failed:', response.statusText);
    }

    return isValid;
  } catch (error) {
    console.error('[LTX] API key validation error:', error);
    return false;
  }
}

/**
 * Mock implementation for development/testing
 * Simulates video generation completing after 10 seconds
 */
function mockLtxGeneration(request: LtxGenerateRequest): { jobId: string } {
  const jobId = `mock-ltx-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  mockLtxJobs.set(jobId, {
    id: jobId,
    status: 'IN_QUEUE',
    startTime: Date.now(),
    prompt: request.prompt,
    model: request.model
  });

  console.log('[LTX Mock] Job created', { jobId, model: request.model });

  // Simulate status progression
  setTimeout(() => {
    const job = mockLtxJobs.get(jobId);
    if (job) {
      job.status = 'IN_PROGRESS';
      mockLtxJobs.set(jobId, job);
      console.log('[LTX Mock] Job processing', { jobId });
    }
  }, 2000);

  setTimeout(() => {
    const job = mockLtxJobs.get(jobId);
    if (job) {
      job.status = 'COMPLETED';
      mockLtxJobs.set(jobId, job);
      console.log('[LTX Mock] Job completed', { jobId });
    }
  }, 10000);

  return { jobId };
}

/**
 * Mock status check for development/testing
 */
function mockLtxStatus(jobId: string): LtxVideoResponse {
  const job = mockLtxJobs.get(jobId);

  if (!job) {
    console.warn('[LTX Mock] Job not found', { jobId });
    return {
      id: jobId,
      status: 'FAILED',
      error: {
        message: 'Job not found'
      }
    };
  }

  // Return completed status with mock video URL after 10 seconds
  if (job.status === 'COMPLETED') {
    return {
      id: jobId,
      status: 'COMPLETED',
      videoUrl: `https://mock-ltx-videos.example.com/${jobId}.mp4`,
      thumbnailUrl: `https://mock-ltx-videos.example.com/${jobId}-thumb.jpg`
    };
  }

  return {
    id: jobId,
    status: job.status,
  };
}
