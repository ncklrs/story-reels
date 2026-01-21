import { Queue } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

export interface RemotionRenderJob {
  productVideoId: string;
  scenes: Array<{
    videoUrl: string;
    durationInFrames: number;
    transition?: {
      type: 'none' | 'crossfade' | 'wipe' | 'slide';
      durationInFrames?: number;
    };
  }>;
  overlays?: Array<{
    id: string;
    text: string;
    position: 'top' | 'center' | 'bottom' | 'custom';
    customPosition?: { x: number; y: number };
    style: {
      fontFamily: string;
      fontSize: number;
      fontWeight: string;
      color: string;
      textAlign: 'left' | 'center' | 'right';
      letterSpacing?: number;
      lineHeight?: number;
    };
    animation: 'none' | 'fade' | 'slide' | 'typewriter';
    animationDuration?: number;
    background?: {
      enabled: boolean;
      color: string;
      opacity: number;
      padding: number;
      borderRadius?: number;
    };
    startFrame: number;
    durationInFrames: number;
  }>;
  audio?: {
    url?: string;
    volume?: number;
    fadeIn?: number;
    fadeOut?: number;
  };
  exportFormat?: {
    aspectRatio: '16:9' | '9:16' | '1:1';
    resolution: '1080p' | '720p' | '480p';
    width: number;
    height: number;
  };
}

export const remotionRenderQueue = new Queue<RemotionRenderJob>('remotion-render', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: {
      age: 24 * 3600, // 24 hours
      count: 1000,
    },
    removeOnFail: {
      age: 7 * 24 * 3600, // 7 days
    },
  },
});
