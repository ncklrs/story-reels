/**
 * Cloudflare R2 Storage Integration
 *
 * Provides video file upload, download, and signed URL generation for R2 storage.
 * Uses S3-compatible API via AWS SDK.
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// Initialize R2 client with S3-compatible configuration
const r2Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

const BUCKET_NAME = process.env.R2_BUCKET_NAME!;

/**
 * Upload video file to R2 storage
 * @param key - Storage key (path) for the file
 * @param file - File buffer to upload
 * @param contentType - MIME type (default: video/mp4)
 * @returns The storage key of the uploaded file
 */
export async function uploadVideoToR2(
  key: string,
  file: Buffer,
  contentType: string = 'video/mp4'
): Promise<string> {
  try {
    await r2Client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: file,
        ContentType: contentType,
      })
    );
    return key;
  } catch (error) {
    console.error('Failed to upload to R2:', error);
    throw new Error(`R2 upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Get signed URL for accessing a video in R2
 * @param key - Storage key of the file
 * @param expiresIn - URL expiration time in seconds (default: 1 hour)
 * @returns Signed URL for temporary access
 */
export async function getSignedR2Url(
  key: string,
  expiresIn: number = 3600
): Promise<string> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    const signedUrl = await getSignedUrl(r2Client, command, { expiresIn });
    return signedUrl;
  } catch (error) {
    console.error('Failed to generate signed URL:', error);
    throw new Error(`R2 signed URL generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Delete video file from R2 storage
 * @param key - Storage key of the file to delete
 */
export async function deleteFromR2(key: string): Promise<void> {
  try {
    await r2Client.send(
      new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
      })
    );
  } catch (error) {
    console.error('Failed to delete from R2:', error);
    throw new Error(`R2 deletion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Check if file exists in R2 storage
 * @param key - Storage key to check
 * @returns true if file exists, false otherwise
 */
export async function fileExistsInR2(key: string): Promise<boolean> {
  try {
    await r2Client.send(
      new HeadObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
      })
    );
    return true;
  } catch (error: any) {
    if (error.name === 'NotFound') {
      return false;
    }
    throw error;
  }
}

/**
 * Generate storage key for video files
 * @param storyboardId - ID of the storyboard
 * @param sceneId - ID of the scene
 * @param format - Video format (mp4, webm)
 * @returns Storage key path
 */
export function generateVideoKey(
  storyboardId: string,
  sceneId: string,
  format: 'mp4' | 'webm' = 'mp4'
): string {
  const timestamp = Date.now();
  return `videos/${storyboardId}/${sceneId}-${timestamp}.${format}`;
}

/**
 * Generate storage key for exported timeline videos
 * @param timelineId - ID of the timeline
 * @param format - Video format (mp4, webm)
 * @returns Storage key path
 */
export function generateExportKey(
  timelineId: string,
  format: 'mp4' | 'webm' = 'mp4'
): string {
  const timestamp = Date.now();
  return `exports/${timelineId}-${timestamp}.${format}`;
}
