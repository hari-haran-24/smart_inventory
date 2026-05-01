#!/bin/bash
export PATH=$PATH:/usr/local/bin:/opt/homebrew/bin

echo "=== STEP 2: Rebuild & Redeploy Frontend to S3 ==="
cd /Users/hariharan/Desktop/inven_mange/frontend

# Ensure all dependencies are installed
npm install --legacy-peer-deps

# Use npx to ensure vite is found
npx vite build

# Sync to S3
aws s3 sync dist/ s3://inventrack-app-275023965454 --region us-east-1

echo ""
echo "🎉 Frontend redeployment complete!"
echo "🔗 Frontend: http://inventrack-app-275023965454.s3-website-us-east-1.amazonaws.com"
