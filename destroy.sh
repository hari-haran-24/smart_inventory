#!/bin/bash
export PATH=$PATH:/usr/local/bin:/opt/homebrew/bin

echo "⚠️  WARNING: This will permanently delete your AWS resources!"
read -p "Are you sure you want to proceed? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]
then
    echo "=== STEP 1: Removing Backend (Serverless) ==="
    cd backend
    export $(grep -v '^#' .env | xargs)
    npx serverless@3 remove --stage prod

    echo "=== STEP 2: Removing Frontend (S3) ==="
    aws s3 rm s3://inventrack-app-275023965454 --recursive
    aws s3 rb s3://inventrack-app-275023965454 --force

    echo "=== STEP 3: Removing RDS Database (inventory-db) ==="
    aws rds delete-db-instance --db-instance-identifier inventory-db --skip-final-snapshot
    echo "⏳ RDS deletion started (this takes about 5-10 minutes to finish in the background)."

    echo "✅ All resources have been removed from AWS."
else
    echo "Aborted."
fi
