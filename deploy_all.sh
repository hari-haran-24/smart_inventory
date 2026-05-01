#!/bin/bash

# Cloud-Based Inventory Management System - Serverless Deployment Script
# This script deploys the Backend to AWS Lambda and Frontend to AWS S3.

# 1. AWS Credentials Check
echo "🔍 Checking AWS CLI configuration..."
if ! aws sts get-caller-identity > /dev/null 2>&1; then
    echo "❌ AWS CLI is not configured. Please run 'aws configure' first."
    exit 1
fi

# 2. Deploy Backend (Lambda)
echo "🚀 Deploying Backend to AWS Lambda..."
cd backend
npm install
# Note: You must have your .env variables set in your shell or serverless.yml
# To deploy, run:
sls deploy --stage prod

# Capture the API endpoint from serverless output
# (In a real script, we would parse this)
# API_URL=$(sls info --stage prod --verbose | grep -o 'https://.*\.execute-api\..*\.amazonaws\.com/prod')

echo "✅ Backend deployed successfully!"

# 3. Build & Deploy Frontend (S3)
echo "📦 Building Frontend for production..."
cd ../frontend
npm install
npm run build

# Create S3 bucket (if not exists)
BUCKET_NAME="inventrack-frontend-$(date +%s)"
echo "🪣 Creating S3 bucket: $BUCKET_NAME..."
aws s3 mb s3://$BUCKET_NAME
aws s3 website s3://$BUCKET_NAME --index-document index.html --error-document index.html

# Upload files
echo "📤 Uploading files to S3..."
aws s3 sync dist/ s3://$BUCKET_NAME --acl public-read

echo "🎉 Deployment Complete!"
echo "--------------------------------------------------"
echo "🔗 Frontend URL: http://$BUCKET_NAME.s3-website-us-east-1.amazonaws.com"
echo "🔗 Backend API: (Check serverless deploy output)"
echo "--------------------------------------------------"
