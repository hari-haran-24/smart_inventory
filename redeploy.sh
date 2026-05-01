#!/bin/bash
export PATH=$PATH:/usr/local/bin:/opt/homebrew/bin

echo "=== STEP 1: Redeploy Backend to Lambda ==="
cd backend
npm install --legacy-peer-deps
npm install serverless-offline serverless-dotenv-plugin --save-dev --legacy-peer-deps
export $(grep -v '^#' .env | xargs)
npx serverless@3 deploy --stage prod

echo ""
echo "=== STEP 2: Rebuild & Redeploy Frontend to S3 ==="
cd ../frontend
npm install --legacy-peer-deps
npm run build
aws s3 sync dist/ s3://inventrack-app-275023965454 --region us-east-1

echo ""
echo "🎉 Full redeployment complete!"
echo "🔗 Frontend: http://inventrack-app-275023965454.s3-website-us-east-1.amazonaws.com"
echo "🔗 API: https://d8d9nth51i.execute-api.us-east-1.amazonaws.com/prod/api"
