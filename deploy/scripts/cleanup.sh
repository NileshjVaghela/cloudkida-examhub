#!/bin/bash
# Cleanup script - removes all AWS resources
# Usage: ./cleanup.sh [environment] [region] [profile]
# WARNING: This will delete ALL resources including the database!

ENVIRONMENT="${1:-development}"
REGION="${2:-us-east-1}"
PROFILE="${3:-default}"
STACK_NAME="${ENVIRONMENT}-examhub"

echo "⚠️  WARNING: This will delete ALL resources for environment: $ENVIRONMENT"
echo "This includes the database, all data will be lost!"
read -p "Type 'DELETE' to confirm: " CONFIRM
[ "$CONFIRM" != "DELETE" ] && { echo "Cancelled."; exit 0; }

echo "🗑️  Deleting ECS services..."
CLUSTER="${ENVIRONMENT}-examhub-cluster"
for SVC in "${ENVIRONMENT}-examhub-backend-svc" "${ENVIRONMENT}-examhub-frontend-svc"; do
  aws ecs update-service --cluster $CLUSTER --service $SVC --desired-count 0 \
    --profile $PROFILE --region $REGION 2>/dev/null || true
  aws ecs delete-service --cluster $CLUSTER --service $SVC --force \
    --profile $PROFILE --region $REGION 2>/dev/null || true
done

echo "🗑️  Emptying ECR repositories..."
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --profile $PROFILE --query Account --output text)
for REPO in "${ENVIRONMENT}-examhub-backend" "${ENVIRONMENT}-examhub-frontend"; do
  aws ecr list-images --repository-name $REPO --profile $PROFILE --region $REGION \
    --query 'imageIds[*]' --output json 2>/dev/null | \
    xargs -I{} aws ecr batch-delete-image --repository-name $REPO \
    --image-ids {} --profile $PROFILE --region $REGION 2>/dev/null || true
done

echo "🗑️  Removing RDS deletion protection..."
aws rds modify-db-instance --db-instance-identifier "${ENVIRONMENT}-examhub-db" \
  --no-deletion-protection --apply-immediately \
  --profile $PROFILE --region $REGION 2>/dev/null || true
sleep 30

echo "🗑️  Deleting CloudFormation stack (this takes ~10 minutes)..."
aws cloudformation delete-stack --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION
aws cloudformation wait stack-delete-complete --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION

echo "🗑️  Deleting DynamoDB tables..."
aws dynamodb delete-table --table-name "${ENVIRONMENT}-examhub-coupons" \
  --profile $PROFILE --region $REGION 2>/dev/null || true
aws dynamodb delete-table --table-name "${ENVIRONMENT}-examhub-login-attempts" \
  --profile $PROFILE --region $REGION 2>/dev/null || true

echo "✅ Cleanup complete"
