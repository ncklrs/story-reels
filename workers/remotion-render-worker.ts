import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { renderMediaOnLambda, getRenderProgress } from '@remotion/lambda/client';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { put } from '@vercel/blob';
import { PrismaClient } from '@prisma/client';
import type { RemotionRenderJob } from '../lib/queues/remotion-render-queue';
import { REMOTION_LAMBDA_CONFIG } from '../remotion/config/lambda';

const prisma = new PrismaClient();

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null,
});

const s3Client = new S3Client({
  region: REMOTION_LAMBDA_CONFIG.region,
  credentials: {
    accessKeyId: process.env.REMOTION_AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.REMOTION_AWS_SECRET_ACCESS_KEY || '',
  },
});

async function processRender(job: Job<RemotionRenderJob>) {
  const { productVideoId, scenes, audio } = job.data;

  try {
    // Update status to rendering
    await prisma.productVideo.update({
      where: { id: productVideoId },
      data: { status: 'rendering' },
    });

    // Validate environment variables
    const functionName = process.env.REMOTION_FUNCTION_NAME;
    const siteId = process.env.REMOTION_SITE_ID;

    if (!functionName || !siteId) {
      throw new Error('REMOTION_FUNCTION_NAME and REMOTION_SITE_ID must be set');
    }

    // Start render on Lambda
    console.log(`Starting Remotion render for ProductVideo ${productVideoId}`);
    const renderResponse = await renderMediaOnLambda({
      region: REMOTION_LAMBDA_CONFIG.region,
      functionName,
      serveUrl: siteId,
      composition: 'ProductVideo',
      inputProps: {
        scenes,
        audio,
      },
      codec: 'h264',
      imageFormat: 'jpeg',
      maxRetries: 1,
      framesPerLambda: 20,
      privacy: 'public',
    });

    console.log(`Render started: ${renderResponse.renderId}`);

    // Poll for completion
    let progress = 0;
    while (progress < 100) {
      const progressResponse = await getRenderProgress({
        renderId: renderResponse.renderId,
        bucketName: renderResponse.bucketName,
        functionName,
        region: REMOTION_LAMBDA_CONFIG.region,
      });

      progress = Math.round((progressResponse.overallProgress || 0) * 100);

      // Update job progress
      await job.updateProgress(progress);

      console.log(`Render progress: ${progress}%`);

      if (progressResponse.done) {
        if (progressResponse.outputFile) {
          console.log(`Render complete: ${progressResponse.outputFile}`);

          // Download from S3
          console.log('Downloading rendered video from S3...');
          const s3Response = await s3Client.send(
            new GetObjectCommand({
              Bucket: renderResponse.bucketName,
              Key: progressResponse.outputFile,
            })
          );

          if (!s3Response.Body) {
            throw new Error('No video data received from S3');
          }

          // Convert stream to buffer
          const chunks: Uint8Array[] = [];
          for await (const chunk of s3Response.Body as any) {
            chunks.push(chunk);
          }
          const videoBuffer = Buffer.concat(chunks);

          // Upload to R2/Vercel Blob
          console.log('Uploading to R2 storage...');
          const blob = await put(`product-videos/${productVideoId}.mp4`, videoBuffer, {
            access: 'public',
            contentType: 'video/mp4',
          });

          // Update ProductVideo record
          await prisma.productVideo.update({
            where: { id: productVideoId },
            data: {
              videoUrl: blob.url,
              status: 'completed',
            },
          });

          console.log(`ProductVideo ${productVideoId} completed: ${blob.url}`);
          return { success: true, videoUrl: blob.url };
        } else if (progressResponse.errors) {
          throw new Error(`Render failed: ${progressResponse.errors}`);
        }
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Render completed but no output file found');
  } catch (error) {
    console.error(`Render failed for ProductVideo ${productVideoId}:`, error);

    // Update status to failed
    await prisma.productVideo.update({
      where: { id: productVideoId },
      data: {
        status: 'failed',
      },
    });

    throw error;
  }
}

// Create worker
const worker = new Worker<RemotionRenderJob>('remotion-render', processRender, {
  connection,
  concurrency: 2, // Process 2 renders at a time
});

worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err);
});

worker.on('error', (err) => {
  console.error('Worker error:', err);
});

console.log('Remotion render worker started');
