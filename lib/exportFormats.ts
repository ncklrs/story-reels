export type AspectRatio = '16:9' | '9:16' | '1:1';
export type Resolution = '1080p' | '720p' | '480p';

export interface ExportFormat {
  aspectRatio: AspectRatio;
  resolution: Resolution;
  width: number;
  height: number;
  codec: 'h264';
  fps: 30;
}

export interface ExportFormatConfig {
  aspectRatio: AspectRatio;
  resolution: Resolution;
}

export const ASPECT_RATIOS: Record<
  AspectRatio,
  { label: string; description: string; icon: string }
> = {
  '16:9': {
    label: 'Landscape (16:9)',
    description: 'YouTube, Desktop',
    icon: '🖥️',
  },
  '9:16': {
    label: 'Portrait (9:16)',
    description: 'TikTok, Instagram Reels',
    icon: '📱',
  },
  '1:1': {
    label: 'Square (1:1)',
    description: 'Instagram Feed',
    icon: '⬛',
  },
};

export const RESOLUTIONS: Record<
  Resolution,
  { label: string; width16x9: number; height16x9: number }
> = {
  '1080p': { label: '1080p (Full HD)', width16x9: 1920, height16x9: 1080 },
  '720p': { label: '720p (HD)', width16x9: 1280, height16x9: 720 },
  '480p': { label: '480p (SD)', width16x9: 854, height16x9: 480 },
};

export function getExportFormat(config: ExportFormatConfig): ExportFormat {
  const resolutionData = RESOLUTIONS[config.resolution];
  let width = resolutionData.width16x9;
  let height = resolutionData.height16x9;

  // Adjust dimensions based on aspect ratio
  switch (config.aspectRatio) {
    case '16:9':
      // Already set
      break;
    case '9:16':
      // Swap and adjust
      width = resolutionData.height16x9;
      height = Math.round((width * 16) / 9);
      break;
    case '1:1':
      // Square - use height for both
      width = resolutionData.height16x9;
      height = resolutionData.height16x9;
      break;
  }

  return {
    aspectRatio: config.aspectRatio,
    resolution: config.resolution,
    width,
    height,
    codec: 'h264',
    fps: 30,
  };
}

export function getCompositionDimensions(aspectRatio: AspectRatio, resolution: Resolution): {
  width: number;
  height: number;
} {
  const format = getExportFormat({ aspectRatio, resolution });
  return { width: format.width, height: format.height };
}
