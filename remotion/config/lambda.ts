import { AwsRegion } from '@remotion/lambda';

/**
 * Remotion Lambda Configuration
 *
 * This file contains configuration for deploying and using Remotion Lambda
 * for serverless video rendering.
 */

export const REMOTION_LAMBDA_CONFIG = {
  // AWS Region for Lambda deployment
  region: (process.env.REMOTION_AWS_REGION || 'us-east-1') as AwsRegion,

  // S3 bucket for render outputs
  bucketName: process.env.REMOTION_S3_BUCKET || 'ai-video-pro-renders',

  // Lambda function memory (MB)
  memorySize: 2048,

  // Lambda timeout (seconds) - max 900s (15 min)
  timeout: 900,

  // Disk space (MB) - can be 512-10240
  diskSizeInMb: 2048,
};

/**
 * Environment variables required for Remotion Lambda:
 *
 * - REMOTION_AWS_ACCESS_KEY_ID: AWS access key ID
 * - REMOTION_AWS_SECRET_ACCESS_KEY: AWS secret access key
 * - REMOTION_AWS_REGION: AWS region (default: us-east-1)
 * - REMOTION_S3_BUCKET: S3 bucket name for render outputs
 */

export function validateLambdaConfig(): void {
  const required = [
    'REMOTION_AWS_ACCESS_KEY_ID',
    'REMOTION_AWS_SECRET_ACCESS_KEY',
  ];

  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required Remotion Lambda environment variables: ${missing.join(', ')}`
    );
  }
}
