#!/bin/bash

# Deploy Remotion Lambda Function
# This script deploys the Remotion Lambda function to AWS

set -e

echo "Deploying Remotion Lambda..."

# Check for required environment variables
if [ -z "$REMOTION_AWS_ACCESS_KEY_ID" ]; then
  echo "Error: REMOTION_AWS_ACCESS_KEY_ID not set"
  exit 1
fi

if [ -z "$REMOTION_AWS_SECRET_ACCESS_KEY" ]; then
  echo "Error: REMOTION_AWS_SECRET_ACCESS_KEY not set"
  exit 1
fi

# Set defaults
export REMOTION_AWS_REGION=${REMOTION_AWS_REGION:-us-east-1}
export REMOTION_S3_BUCKET=${REMOTION_S3_BUCKET:-ai-video-pro-renders}

echo "Region: $REMOTION_AWS_REGION"
echo "Bucket: $REMOTION_S3_BUCKET"

# Deploy Lambda function
echo "Deploying Lambda function..."
npx remotion lambda functions deploy \
  --region=$REMOTION_AWS_REGION \
  --memory=2048 \
  --timeout=900 \
  --disk=2048

# Create S3 bucket if it doesn't exist
echo "Creating S3 bucket (if not exists)..."
npx remotion lambda sites create \
  remotion/index.ts \
  --region=$REMOTION_AWS_REGION

echo "Deployment complete!"
echo ""
echo "Next steps:"
echo "1. Save the function name and site ID from above"
echo "2. Set REMOTION_FUNCTION_NAME and REMOTION_SITE_ID in your .env file"
echo "3. Test with: npm run remotion:test-render"
