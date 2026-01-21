import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  generateLtxVideo,
  getLtxVideoStatus,
  validateFalApiKey,
  calculateLtxCost,
} from '../../lib/integrations/fal';
import { LtxGenerateRequest } from '../../lib/types';

/**
 * LTX Integration Tests (Mock Mode)
 *
 * US-024: Verify LTX integration works in mock mode
 * - Set FAL_MOCK_MODE=true in environment
 * - Generate video with provider='ltx' via API
 * - Job completes after ~10 seconds with mock video URL
 * - Status endpoint shows progress updates
 */

describe('LTX Integration (Mock Mode)', () => {
  const mockApiKey = 'test-fal-api-key';

  const mockRequest: LtxGenerateRequest = {
    prompt: 'A cinematic product shot of a premium watch on a marble surface',
    model: 'ltx-video-13b',
    duration: 4,
    aspectRatio: '16:9',
    resolution: '720p',
  };

  beforeEach(() => {
    // Ensure mock mode is enabled for tests
    process.env.FAL_MOCK_MODE = 'true';
  });

  afterEach(() => {
    // Clean up
    delete process.env.FAL_MOCK_MODE;
  });

  describe('generateLtxVideo', () => {
    it('should generate a video job ID in mock mode', async () => {
      const result = await generateLtxVideo(mockApiKey, mockRequest);

      expect(result).toHaveProperty('jobId');
      expect(result.jobId).toContain('mock-ltx-');
    });

    it('should handle 13b model', async () => {
      const request: LtxGenerateRequest = {
        ...mockRequest,
        model: 'ltx-video-13b',
      };

      const result = await generateLtxVideo(mockApiKey, request);
      expect(result.jobId).toBeDefined();
      expect(result.jobId).toContain('mock-ltx-');
    });

    it('should handle 2b model', async () => {
      const request: LtxGenerateRequest = {
        ...mockRequest,
        model: 'ltx-video-2b',
      };

      const result = await generateLtxVideo(mockApiKey, request);
      expect(result.jobId).toBeDefined();
      expect(result.jobId).toContain('mock-ltx-');
    });

    it('should handle different aspect ratios', async () => {
      const aspectRatios: Array<'16:9' | '9:16' | '1:1'> = ['16:9', '9:16', '1:1'];

      for (const aspectRatio of aspectRatios) {
        const request: LtxGenerateRequest = {
          ...mockRequest,
          aspectRatio,
        };

        const result = await generateLtxVideo(mockApiKey, request);
        expect(result.jobId).toBeDefined();
      }
    });

    it('should handle different durations', async () => {
      const durations = [4, 8, 12];

      for (const duration of durations) {
        const request: LtxGenerateRequest = {
          ...mockRequest,
          duration,
        };

        const result = await generateLtxVideo(mockApiKey, request);
        expect(result.jobId).toBeDefined();
      }
    });

    it('should handle image reference for image-to-video', async () => {
      const request: LtxGenerateRequest = {
        ...mockRequest,
        imageReference: 'https://example.com/product-image.jpg',
      };

      const result = await generateLtxVideo(mockApiKey, request);
      expect(result.jobId).toBeDefined();
    });
  });

  describe('getLtxVideoStatus', () => {
    it('should return IN_QUEUE status initially', async () => {
      const { jobId } = await generateLtxVideo(mockApiKey, mockRequest);
      const status = await getLtxVideoStatus(mockApiKey, jobId);

      expect(status).toHaveProperty('id', jobId);
      expect(['IN_QUEUE', 'IN_PROGRESS', 'COMPLETED']).toContain(status.status);
    });

    it('should transition to IN_PROGRESS status', async () => {
      const { jobId } = await generateLtxVideo(mockApiKey, mockRequest);

      // Wait for processing status (after 2 seconds in mock mode)
      await new Promise(resolve => setTimeout(resolve, 2500));

      const status = await getLtxVideoStatus(mockApiKey, jobId);
      expect(['IN_PROGRESS', 'COMPLETED']).toContain(status.status);
    });

    it('should complete with video URL after 10 seconds', async () => {
      const { jobId } = await generateLtxVideo(mockApiKey, mockRequest);

      // Wait for completion (10 seconds in mock mode)
      await new Promise(resolve => setTimeout(resolve, 10500));

      const status = await getLtxVideoStatus(mockApiKey, jobId);
      expect(status.status).toBe('COMPLETED');
      expect(status.videoUrl).toBeDefined();
      expect(status.videoUrl).toContain('mock-ltx-videos');
      expect(status.thumbnailUrl).toBeDefined();
    }, 15000); // Increase timeout for this test

    it('should return FAILED status for non-existent job', async () => {
      const status = await getLtxVideoStatus(mockApiKey, 'non-existent-job-id');

      expect(status.status).toBe('FAILED');
      expect(status.error).toBeDefined();
      expect(status.error?.message).toContain('not found');
    });

    it('should track progress through status transitions', async () => {
      const { jobId } = await generateLtxVideo(mockApiKey, mockRequest);
      const statusHistory: string[] = [];

      // Poll status multiple times to track progression
      for (let i = 0; i < 6; i++) {
        const status = await getLtxVideoStatus(mockApiKey, jobId);
        statusHistory.push(status.status);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      // Should see progression: IN_QUEUE -> IN_PROGRESS -> COMPLETED
      expect(statusHistory).toContain('IN_QUEUE');
      expect(statusHistory).toContain('IN_PROGRESS');
      expect(statusHistory).toContain('COMPLETED');
    }, 20000); // Increase timeout for this test
  });

  describe('validateFalApiKey', () => {
    it('should validate API key in mock mode', async () => {
      const isValid = await validateFalApiKey(mockApiKey);
      expect(isValid).toBe(true);
    });

    it('should accept any API key in mock mode', async () => {
      const isValid = await validateFalApiKey('any-key-works-in-mock-mode');
      expect(isValid).toBe(true);
    });
  });

  describe('calculateLtxCost', () => {
    it('should calculate cost based on seconds', () => {
      // LTX cost: $0.019 per second
      expect(calculateLtxCost(1)).toBeCloseTo(0.019, 3);
      expect(calculateLtxCost(10)).toBeCloseTo(0.19, 3);
      expect(calculateLtxCost(60)).toBeCloseTo(1.14, 2);
    });

    it('should calculate cost for common durations', () => {
      // 4 seconds
      expect(calculateLtxCost(4)).toBeCloseTo(0.076, 3);
      // 8 seconds
      expect(calculateLtxCost(8)).toBeCloseTo(0.152, 3);
      // 12 seconds
      expect(calculateLtxCost(12)).toBeCloseTo(0.228, 3);
    });

    it('should handle zero seconds', () => {
      expect(calculateLtxCost(0)).toBe(0);
    });
  });
});

describe('LTX Integration (Real API Mode)', () => {
  beforeEach(() => {
    // Disable mock mode
    process.env.FAL_MOCK_MODE = 'false';
  });

  afterEach(() => {
    delete process.env.FAL_MOCK_MODE;
  });

  describe('Error Handling', () => {
    it('should handle invalid API key gracefully', async () => {
      const mockRequest: LtxGenerateRequest = {
        prompt: 'Test prompt',
        model: 'ltx-video-13b',
        duration: 4,
        aspectRatio: '16:9',
        resolution: '720p',
      };

      // This will fail with real API, but error should be handled
      try {
        await generateLtxVideo('invalid-api-key', mockRequest);
      } catch (error: any) {
        expect(error).toBeDefined();
        expect(error.code).toBeDefined();
        // Should be an authentication error
        expect(['INVALID_API_KEY', 'SERVICE_UNAVAILABLE']).toContain(error.code);
      }
    });
  });
});

describe('LTX Worker Integration (Simulated)', () => {
  const mockApiKey = 'test-fal-api-key';

  beforeEach(() => {
    process.env.FAL_MOCK_MODE = 'true';
  });

  afterEach(() => {
    delete process.env.FAL_MOCK_MODE;
  });

  it('should simulate full video generation workflow', async () => {
    // Simulate what the worker does:
    // 1. Generate video
    const mockRequest: LtxGenerateRequest = {
      prompt: 'UGC style product showcase',
      model: 'ltx-video-13b',
      duration: 8,
      aspectRatio: '9:16',
      resolution: '1080p',
    };

    const { jobId } = await generateLtxVideo(mockApiKey, mockRequest);
    expect(jobId).toBeDefined();
    console.log('[Test] Job created:', jobId);

    // 2. Poll for completion
    let attempts = 0;
    let finalStatus: any = null;

    while (attempts < 12) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const status = await getLtxVideoStatus(mockApiKey, jobId);
      console.log(`[Test] Status check ${attempts + 1}:`, status.status);

      if (status.status === 'COMPLETED') {
        finalStatus = status;
        break;
      }

      if (status.status === 'FAILED') {
        throw new Error(`Job failed: ${status.error?.message}`);
      }

      attempts++;
    }

    // 3. Verify completion
    expect(finalStatus).not.toBeNull();
    expect(finalStatus.status).toBe('COMPLETED');
    expect(finalStatus.videoUrl).toBeDefined();
    expect(finalStatus.videoUrl).toContain('.mp4');

    console.log('[Test] Video URL:', finalStatus.videoUrl);
  }, 15000);
});
