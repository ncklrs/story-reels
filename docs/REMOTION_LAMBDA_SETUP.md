# Remotion Lambda Setup Guide

This guide covers deploying Remotion Lambda for serverless video rendering.

## Prerequisites

1. AWS Account with appropriate permissions
2. AWS Access Key ID and Secret Access Key
3. Node.js and npm installed

## IAM Permissions Required

Create an IAM user with the following minimum permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "lambda:CreateFunction",
        "lambda:UpdateFunctionCode",
        "lambda:UpdateFunctionConfiguration",
        "lambda:GetFunction",
        "lambda:InvokeFunction",
        "lambda:DeleteFunction",
        "lambda:PublishVersion",
        "lambda:CreateAlias",
        "lambda:GetAlias",
        "lambda:UpdateAlias"
      ],
      "Resource": "arn:aws:lambda:*:*:function:remotion-*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:CreateBucket",
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject",
        "s3:ListBucket",
        "s3:PutBucketPolicy",
        "s3:PutBucketCors"
      ],
      "Resource": [
        "arn:aws:s3:::remotion-*",
        "arn:aws:s3:::remotion-*/*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "iam:CreateRole",
        "iam:AttachRolePolicy",
        "iam:PassRole",
        "iam:GetRole"
      ],
      "Resource": "arn:aws:iam::*:role/remotion-*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:*:*:log-group:/aws/lambda/remotion-*"
    }
  ]
}
```

## Environment Variables

Create a `.env.local` file with:

```bash
# AWS Credentials
REMOTION_AWS_ACCESS_KEY_ID=your_access_key_id
REMOTION_AWS_SECRET_ACCESS_KEY=your_secret_access_key

# AWS Region (default: us-east-1)
REMOTION_AWS_REGION=us-east-1

# S3 Bucket for renders (will be created if doesn't exist)
REMOTION_S3_BUCKET=ai-video-pro-renders

# After deployment, add these:
REMOTION_FUNCTION_NAME=remotion-render-[hash]
REMOTION_SITE_ID=siteid-[hash]
```

## Deployment Steps

1. **Set environment variables:**
   ```bash
   source .env.local
   ```

2. **Run deployment script:**
   ```bash
   npm run remotion:deploy
   ```

   Or manually:
   ```bash
   npx remotion lambda functions deploy \
     --region=us-east-1 \
     --memory=2048 \
     --timeout=900 \
     --disk=2048
   ```

3. **Deploy the Remotion site bundle:**
   ```bash
   npx remotion lambda sites create remotion/index.ts \
     --region=us-east-1
   ```

4. **Save the output:**
   - Function name (e.g., `remotion-render-4-0-407-mem2048mb-disk2048mb-240sec`)
   - Site ID (e.g., `siteid-xxxxx`)

   Add these to your `.env.local` file.

## Test Render

After deployment, test with:

```bash
npm run remotion:test-render
```

Or manually:

```bash
npx remotion lambda render \
  --region=us-east-1 \
  --function-name=remotion-render-... \
  Placeholder \
  output.mp4
```

## Cost Estimation

### Lambda Costs
- **Memory:** 2048 MB
- **Typical render time:** 30-120 seconds per video
- **Lambda pricing (us-east-1):**
  - $0.0000000167 per GB-second
  - With 2 GB memory: ~$0.0033 per minute

**Example:**
- 60-second video render in 60 seconds
- 2 GB × 60 seconds = 120 GB-seconds
- Cost: 120 × $0.0000000167 = **~$0.002 per render**

### S3 Costs
- **Storage:** $0.023 per GB/month
- **Data transfer out:** $0.09 per GB (first 10 TB)
- **Typical video:** 10-50 MB

**Example:**
- 100 videos/month × 30 MB = 3 GB storage
- Storage cost: 3 × $0.023 = **$0.069/month**
- Download cost: 3 GB × $0.09 = **$0.27/month**

### Total Estimated Costs
- **Per render:** $0.002 - $0.005
- **100 renders/month:** $0.20 - $0.50
- **Storage + Transfer (100 videos):** ~$0.35/month
- **Total for 100 videos/month:** ~$0.55 - $0.85

**Note:** Costs may vary based on:
- Video duration and complexity
- Number of scenes
- Render quality settings
- AWS region
- Data transfer patterns

## Troubleshooting

### Function deployment fails
- Check IAM permissions
- Verify AWS credentials are correct
- Ensure region supports Lambda

### Renders timeout
- Increase timeout in lambda config (max 900s)
- Reduce video complexity
- Optimize composition code

### S3 bucket access denied
- Check bucket policy
- Verify CORS configuration
- Ensure Lambda role has S3 permissions

## Cleanup

To remove deployed resources:

```bash
# Delete Lambda function
npx remotion lambda functions delete --region=us-east-1

# Delete site
npx remotion lambda sites rm --site-id=siteid-xxxxx --region=us-east-1

# S3 bucket must be emptied and deleted manually via AWS Console
```
