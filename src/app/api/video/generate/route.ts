import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { makeSoraPrompt } from '@/lib/soraPrompt';
import { calculateSoraCost } from '@/lib/integrations/sora';
import { calculateVeoCost } from '@/lib/integrations/veo';
import { calculateLtxCost } from '@/lib/integrations/fal';
import { addVideoGenerationJob } from '@/lib/queue';
import { validateRequest, videoGenerateRequestSchema } from '@/lib/validation';
import { getApiKeyFromSession } from '@/app/api/auth/session/route';
import { applyRateLimit, videoGenerationLimiter, createRateLimitHeaders, getRateLimitIdentifier, checkRateLimit } from '@/lib/ratelimit';
import { createVideoJob, updateVideoJob } from '@/lib/repositories/videoJobs';
import { createSession } from '@/lib/apiKeySession';
import { getUserIdFromSession } from '@/lib/auth';
import { VideoProvider } from '@/lib/types';
import { PricingProvider } from '@/lib/pricing';
import { checkSufficientCredits, reserveCredits, calculateRequiredCredits } from '@/lib/services/credit-service';

/**
 * POST /api/video/generate
 * Generate a video for a scene using session-based authentication
 * API key is retrieved from HTTP-only cookie, not from request body
 */
export async function POST(request: NextRequest) {
  try {
    // Apply rate limiting (10 requests per minute)
    const rateLimitResponse = await applyRateLimit(request, videoGenerationLimiter);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const body = await request.json();

    // Validate request body
    const validation = validateRequest(videoGenerateRequestSchema, body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error, details: validation.issues },
        { status: 400 }
      );
    }

    const { storyboardId, sceneIds, model, scene, character, presetKey } = validation.data;

    // Default provider to 'ltx' (cheapest option) if not specified, or use DEFAULT_PROVIDER env
    const defaultProvider = (process.env.DEFAULT_PROVIDER || 'ltx') as VideoProvider;
    const provider = validation.data.provider || defaultProvider;

    // Retrieve API key from secure session cookie or use platform API key for LTX
    let apiKey: string | null = null;
    if (provider === 'ltx') {
      // For LTX, use platform's FAL_API_KEY if no user session key
      apiKey = await getApiKeyFromSession(request, provider) || process.env.FAL_API_KEY || null;
    } else {
      apiKey = await getApiKeyFromSession(request, provider);
    }

    if (!apiKey) {
      return NextResponse.json(
        { error: 'No API key found. Please set up your API key first.' },
        { status: 401 }
      );
    }

    // Generate prompt
    const prompt = makeSoraPrompt(scene, character, presetKey);

    // Calculate estimated cost based on provider
    let cost: number;
    if (provider === 'sora') {
      cost = calculateSoraCost(model as 'sora-2' | 'sora-2-pro', scene.duration);
    } else if (provider === 'veo') {
      cost = calculateVeoCost(scene.duration);
    } else {
      // LTX
      cost = calculateLtxCost(scene.duration);
    }

    // Get authenticated user ID (optional - supports guest users)
    const userId = await getUserIdFromSession();

    // Determine if using own API key or platform credits
    // User has their own API key if it's not the platform key
    const userOwnApiKey = await getApiKeyFromSession(request, provider);
    const usedApiKey = !!userOwnApiKey; // True if user provided their own API key

    // If not using own API key, check and reserve credits
    let estimatedCredits = 0;
    let creditReserved = false;

    if (!usedApiKey && userId) {
      // Map provider to pricing provider (handle model variations)
      const pricingProvider: PricingProvider = provider === 'sora'
        ? (model === 'sora-2-pro' ? 'sora-pro' : 'sora')
        : provider as PricingProvider;

      // Calculate required credits
      estimatedCredits = calculateRequiredCredits(pricingProvider, scene.duration);

      // Check sufficient credits
      const creditCheck = await checkSufficientCredits(userId, pricingProvider, scene.duration);
      if (!creditCheck.sufficient) {
        return NextResponse.json(
          {
            error: 'INSUFFICIENT_CREDITS',
            message: 'You do not have enough credits for this video generation.',
            required: creditCheck.required,
            available: creditCheck.available,
            shortfall: creditCheck.shortfall,
          },
          { status: 402 }
        );
      }
    }

    // Create job ID
    const jobId = uuidv4();

    // Reserve credits before creating job (if using platform credits)
    if (!usedApiKey && userId && estimatedCredits > 0) {
      await reserveCredits(userId, estimatedCredits, jobId);
      creditReserved = true;
    }

    // Create job in database
    await createVideoJob({
      id: jobId,
      userId: userId || undefined,
      storyboardId,
      sceneId: scene.id,
      provider,
      prompt,
      estimatedCredits: estimatedCredits > 0 ? estimatedCredits : undefined,
      usedApiKey,
      creditReserved,
    });

    // Create session token to store API key securely (not in Redis/job data)
    const projectId = provider === 'veo' ? process.env.GOOGLE_CLOUD_PROJECT_ID : undefined;
    const sessionToken = createSession(apiKey, provider, projectId);

    // Add job to queue with error handling
    try {
      await addVideoGenerationJob({
        jobId,
        storyboardId,
        sceneId: scene.id,
        provider,
        prompt,
        sessionToken, // Use session token instead of raw API key
        apiKey, // Pass API key for worker to use
        model: provider === 'ltx' ? (model || 'ltx-video-13b') : model,
        size: provider === 'sora' ? '1280x720' : undefined,
        resolution: provider === 'veo' ? '720p' : (provider === 'ltx' ? '720p' : undefined),
        aspectRatio: provider === 'ltx' ? '16:9' : undefined,
        duration: scene.duration
      });
    } catch (queueError: any) {
      // Queue operation failed - mark job as failed in database
      await updateVideoJob(jobId, {
        status: 'failed',
        errorMessage: 'Failed to queue job for processing',
      });
      throw new Error('Failed to queue job for processing. Please try again.');
    }

    // Get rate limit info for headers
    const identifier = getRateLimitIdentifier(request);
    const rateLimitResult = await checkRateLimit(identifier, videoGenerationLimiter);
    const rateLimitHeaders = createRateLimitHeaders(rateLimitResult);

    return NextResponse.json(
      {
        success: true,
        jobId,
        prompt,
        estimatedCost: cost,
        status: 'queued',
      },
      {
        headers: rateLimitHeaders,
      }
    );

  } catch (error: any) {
    console.error('Video generation error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to generate video' },
      { status: 500 }
    );
  }
}
