/**
 * Product Image Processing for AI Video References (US-009)
 * Processes Shopify product images for use with Sora and Veo APIs
 */

export interface ProcessedImage {
  url: string;
  base64?: string;
  width: number;
  height: number;
  position: number;
  format: 'url' | 'base64';
}

const MIN_WIDTH = 1000;
const MIN_HEIGHT = 1000;

/**
 * Process product images for AI video generation
 * @param images Array of product images from Shopify
 * @param maxImages Maximum number of images to process (Sora: 1, Veo: 3)
 * @param provider Which AI provider to format for ('sora' | 'veo')
 * @returns Array of processed image references
 */
export async function processProductImages(
  images: Array<{
    url: string;
    width: number;
    height: number;
    position: number;
    altText?: string;
  }>,
  maxImages: number = 1,
  provider: 'sora' | 'veo' = 'sora'
): Promise<ProcessedImage[]> {
  if (!images || images.length === 0) {
    throw new Error('No product images available');
  }

  // Sort by position (primary image first)
  const sortedImages = [...images].sort((a, b) => a.position - b.position);

  // Filter images by minimum resolution
  const validImages = sortedImages.filter(img => {
    if (img.width < MIN_WIDTH || img.height < MIN_HEIGHT) {
      console.warn(`[Image Processor] Image ${img.url} below minimum resolution`, {
        width: img.width,
        height: img.height,
        minWidth: MIN_WIDTH,
        minHeight: MIN_HEIGHT,
      });
      return false;
    }
    return true;
  });

  if (validImages.length === 0) {
    throw new Error(`No images meet minimum resolution requirement (${MIN_WIDTH}x${MIN_HEIGHT})`);
  }

  // Take only the requested number of images
  const imagesToProcess = validImages.slice(0, maxImages);

  // Process images based on provider
  const processed: ProcessedImage[] = [];

  for (const image of imagesToProcess) {
    try {
      if (provider === 'sora') {
        // Sora requires base64 encoded images
        const base64 = await downloadAndEncodeImage(image.url);
        processed.push({
          url: image.url,
          base64,
          width: image.width,
          height: image.height,
          position: image.position,
          format: 'base64',
        });
      } else {
        // Veo can use URLs directly
        processed.push({
          url: image.url,
          width: image.width,
          height: image.height,
          position: image.position,
          format: 'url',
        });
      }
    } catch (error: any) {
      console.warn(`[Image Processor] Failed to process image ${image.url}:`, error.message);
      // Continue with other images
      continue;
    }
  }

  if (processed.length === 0) {
    throw new Error('Failed to process any images');
  }

  console.log(`[Image Processor] Processed ${processed.length} images for ${provider}`, {
    urls: processed.map(p => p.url),
  });

  return processed;
}

/**
 * Download image and convert to base64
 */
async function downloadAndEncodeImage(url: string): Promise<string> {
  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Get content type from response or default to jpeg
    const contentType = response.headers.get('content-type') || 'image/jpeg';

    // Convert to base64
    const base64 = buffer.toString('base64');

    // Return with data URI prefix
    return `data:${contentType};base64,${base64}`;
  } catch (error: any) {
    throw new Error(`Failed to download and encode image: ${error.message}`);
  }
}

/**
 * Validate image dimensions
 */
export function validateImageDimensions(
  width: number,
  height: number
): { valid: boolean; reason?: string } {
  if (width < MIN_WIDTH || height < MIN_HEIGHT) {
    return {
      valid: false,
      reason: `Image must be at least ${MIN_WIDTH}x${MIN_HEIGHT} pixels`,
    };
  }

  return { valid: true };
}

/**
 * Get best image from array
 * Prioritizes higher resolution and position
 */
export function getBestImage(
  images: Array<{
    url: string;
    width: number;
    height: number;
    position: number;
  }>
): typeof images[0] | null {
  if (!images || images.length === 0) {
    return null;
  }

  // Sort by position first (primary image), then by resolution
  const sorted = [...images].sort((a, b) => {
    // Primary image (position 0) gets priority
    if (a.position !== b.position) {
      return a.position - b.position;
    }

    // Otherwise, prefer higher resolution
    const aPixels = a.width * a.height;
    const bPixels = b.width * b.height;
    return bPixels - aPixels;
  });

  return sorted[0];
}
