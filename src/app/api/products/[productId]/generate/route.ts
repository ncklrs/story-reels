import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import { getApiKeyFromSession } from '@/app/api/auth/session/route';
import { createSession } from '@/lib/apiKeySession';
import { addVideoGenerationJob } from '@/lib/queue';
import { createVideoJob } from '@/lib/repositories/videoJobs';
import { calculateSoraCost } from '@/lib/integrations/sora';
import { calculateVeoCost } from '@/lib/integrations/veo';
import { processProductImages } from '@/lib/productImageProcessor';
import { getTemplateById } from '@/lib/ugcTemplates';

/**
 * Generate Video Scene from Product
 * POST /api/products/:productId/generate
 *
 * Creates a video generation job for a single product scene
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ productId: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { productId } = await params;
    const body = await request.json();
    const { templateId, provider, duration, prompt } = body;

    // Validate required fields
    if (!templateId || !provider || !duration || !prompt) {
      return NextResponse.json(
        { error: 'Missing required fields: templateId, provider, duration, prompt' },
        { status: 400 }
      );
    }

    if (!['sora', 'veo', 'ltx'].includes(provider)) {
      return NextResponse.json(
        { error: 'Invalid provider. Must be "sora", "veo", or "ltx"' },
        { status: 400 }
      );
    }

    if (![4, 8, 12].includes(duration)) {
      return NextResponse.json(
        { error: 'Invalid duration. Must be 4, 8, or 12 seconds' },
        { status: 400 }
      );
    }

    // Fetch product with store relationship
    const product = await prisma.shopifyProduct.findFirst({
      where: {
        id: productId,
        store: {
          userId: session.user.id!,
        },
      },
      include: {
        store: true,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found or access denied' },
        { status: 404 }
      );
    }

    // Verify template exists
    const template = getTemplateById(templateId);
    if (!template) {
      return NextResponse.json({ error: 'Invalid template ID' }, { status: 400 });
    }

    // Get API key from session
    const apiKey = await getApiKeyFromSession(request, provider);
    if (!apiKey) {
      return NextResponse.json(
        { error: `No ${provider.toUpperCase()} API key found in session. Please set up your API key first.` },
        { status: 401 }
      );
    }

    // Process product images
    const productImages = product.images as any[];
    const maxImages = provider === 'sora' ? 1 : 3;

    let imageReferences: string[] = [];
    if (productImages && productImages.length > 0) {
      try {
        const processedImages = await processProductImages(
          productImages.map((img: any) => ({
            url: img.src,
            width: img.width || 1000,
            height: img.height || 1000,
            position: img.position || 0,
            altText: img.alt,
          })),
          maxImages,
          provider
        );

        if (provider === 'sora') {
          // Sora uses base64
          imageReferences = processedImages
            .filter((img) => img.base64)
            .map((img) => img.base64!);
        } else {
          // Veo uses URLs
          imageReferences = processedImages.map((img) => img.url);
        }
      } catch (imageError: any) {
        console.warn('[Product Generate] Image processing failed:', imageError.message);
        // Continue without images
      }
    }

    // Calculate estimated cost
    const cost =
      provider === 'sora'
        ? calculateSoraCost('sora-2', duration as 4 | 8 | 12)
        : calculateVeoCost(duration as 4 | 6 | 8);

    // Create job ID
    const jobId = uuidv4();
    const sceneId = uuidv4(); // Generate a unique scene ID for this generation

    // Create placeholder storyboard for this product video
    // (In the future, this could be linked to a proper product video campaign)
    const storyboard = await prisma.storyboard.create({
      data: {
        userId: session.user.id,
        name: `${product.title} - ${template.name}`,
        presetKey: 'product-video',
        character: {},
        scenes: [
          {
            id: sceneId,
            subject: product.title,
            action: prompt,
            duration,
            imageDataUrl: productImages[0]?.src || null,
          },
        ],
      },
    });

    // Create video job in database
    await createVideoJob({
      id: jobId,
      userId: session.user.id,
      storyboardId: storyboard.id,
      sceneId,
      provider,
      prompt,
    });

    // Create session token
    const projectId = provider === 'veo' ? process.env.GOOGLE_CLOUD_PROJECT_ID : undefined;
    const sessionToken = createSession(apiKey, provider, projectId);

    // Determine model based on provider
    const model = provider === 'sora' ? 'sora-2' : 'veo-3.1-generate-preview';

    // Add job to queue
    try {
      await addVideoGenerationJob({
        jobId,
        storyboardId: storyboard.id,
        sceneId,
        provider,
        prompt,
        sessionToken,
        apiKey,
        model,
        size: provider === 'sora' ? '1280x720' : undefined,
        resolution: provider === 'veo' ? '720p' : undefined,
        duration,
      });
    } catch (queueError: any) {
      console.error('[Product Generate] Queue error:', queueError);
      return NextResponse.json(
        { error: 'Failed to queue job for processing. Please try again.' },
        { status: 500 }
      );
    }

    console.log('[Product Generate] Job created', {
      jobId,
      productId,
      templateId,
      provider,
      duration,
      imageCount: imageReferences.length,
    });

    return NextResponse.json({
      success: true,
      jobId,
      storyboardId: storyboard.id,
      prompt,
      estimatedCost: cost,
      status: 'queued',
      imageReferencesUsed: imageReferences.length,
    });
  } catch (error: any) {
    console.error('[Product Generate] Error:', error);
    return NextResponse.json(
      { error: 'Failed to generate video', details: error.message },
      { status: 500 }
    );
  }
}
