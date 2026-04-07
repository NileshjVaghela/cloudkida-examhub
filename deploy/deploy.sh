#!/bin/bash
# ============================================================
# CloudKida ExamHub - One-Command Deployment Script
# Usage: ./deploy.sh [environment] [region] [profile]
# Example: ./deploy.sh development us-east-1 default
# ============================================================

set -e

ENVIRONMENT="${1:-development}"
REGION="${2:-us-east-1}"
PROFILE="${3:-default}"
STACK_NAME="${ENVIRONMENT}-examhub"

echo "============================================="
echo "  CloudKida ExamHub Deployment"
echo "  Environment: $ENVIRONMENT"
echo "  Region:      $REGION"
echo "  Stack:       $STACK_NAME"
echo "============================================="

# Check prerequisites
command -v aws >/dev/null 2>&1 || { echo "❌ AWS CLI not found. Install from https://aws.amazon.com/cli/"; exit 1; }
command -v docker >/dev/null 2>&1 || { echo "❌ Docker not found. Install from https://docker.com"; exit 1; }

AWS_ACCOUNT_ID=$(aws sts get-caller-identity --profile $PROFILE --query Account --output text)
echo "✅ AWS Account: $AWS_ACCOUNT_ID"

# Collect required parameters
echo ""
echo "📝 Please provide the following parameters:"
read -s -p "Database Password (min 8 chars): " DB_PASSWORD; echo
read -s -p "JWT Secret (min 32 chars): " JWT_SECRET; echo
read -s -p "Coupon JWT Secret (min 32 chars): " COUPON_JWT_SECRET; echo
read -s -p "CAPTCHA JWT Secret (min 32 chars): " CAPTCHA_JWT_SECRET; echo
read -p "Admin Email: " ADMIN_EMAIL
read -p "SES From Email (leave empty to skip): " SES_FROM_EMAIL
read -p "Custom Domain (leave empty to use ALB DNS): " DOMAIN_NAME
read -p "ACM Certificate ARN (leave empty if no domain): " CERT_ARN

# Validate
[ ${#DB_PASSWORD} -lt 8 ] && { echo "❌ DB password too short"; exit 1; }
[ ${#JWT_SECRET} -lt 32 ] && { echo "❌ JWT secret too short"; exit 1; }
[ ${#COUPON_JWT_SECRET} -lt 32 ] && { echo "❌ Coupon JWT secret too short"; exit 1; }
[ ${#CAPTCHA_JWT_SECRET} -lt 32 ] && { echo "❌ CAPTCHA JWT secret too short"; exit 1; }

echo ""
echo "🚀 Step 1: Deploying infrastructure..."
aws cloudformation deploy \
  --stack-name $STACK_NAME \
  --template-file "$(dirname "$0")/cloudformation/infrastructure.yaml" \
  --parameter-overrides \
    Environment=$ENVIRONMENT \
    DBPassword="$DB_PASSWORD" \
    JWTSecret="$JWT_SECRET" \
    CouponJWTSecret="$COUPON_JWT_SECRET" \
    CaptchaJWTSecret="$CAPTCHA_JWT_SECRET" \
    AdminEmail="$ADMIN_EMAIL" \
    SESFromEmail="$SES_FROM_EMAIL" \
    DomainName="$DOMAIN_NAME" \
    CertificateArn="$CERT_ARN" \
  --capabilities CAPABILITY_NAMED_IAM \
  --profile $PROFILE \
  --region $REGION

echo "✅ Infrastructure deployed"

# Get stack outputs
get_output() {
  aws cloudformation describe-stacks --stack-name $STACK_NAME \
    --profile $PROFILE --region $REGION \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

BACKEND_ECR=$(get_output BackendECRUri)
FRONTEND_ECR=$(get_output FrontendECRUri)
APP_URL=$(get_output ApplicationURL)
DB_ENDPOINT=$(get_output DatabaseEndpoint)
USER_POOL_ID=$(get_output CognitoUserPoolId)
CLIENT_ID=$(get_output CognitoClientId)
CLUSTER=$(get_output ECSClusterName)
COUPONS_TABLE=$(get_output CouponsTableName)

echo ""
echo "🐳 Step 2: Building and pushing Docker images..."
aws ecr get-login-password --region $REGION --profile $PROFILE | \
  docker login --username AWS --password-stdin "$AWS_ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com"

COMMIT_HASH=$(git rev-parse --short HEAD 2>/dev/null || echo "latest")

# Build backend
echo "Building backend..."
docker build -t "$BACKEND_ECR:$COMMIT_HASH" -f backend/Dockerfile backend/
docker push "$BACKEND_ECR:$COMMIT_HASH"
docker tag "$BACKEND_ECR:$COMMIT_HASH" "$BACKEND_ECR:latest"
docker push "$BACKEND_ECR:latest"

# Build frontend
echo "Building frontend..."
docker build -t "$FRONTEND_ECR:$COMMIT_HASH" \
  --build-arg NEXT_PUBLIC_API_URL="$APP_URL/api/v1" \
  --build-arg NEXT_PUBLIC_COGNITO_USER_POOL_ID="$USER_POOL_ID" \
  --build-arg NEXT_PUBLIC_COGNITO_CLIENT_ID="$CLIENT_ID" \
  --build-arg NEXT_PUBLIC_COGNITO_REGION="$REGION" \
  -f frontend/Dockerfile frontend/
docker push "$FRONTEND_ECR:$COMMIT_HASH"
docker tag "$FRONTEND_ECR:$COMMIT_HASH" "$FRONTEND_ECR:latest"
docker push "$FRONTEND_ECR:latest"

echo "✅ Images pushed"

echo ""
echo "📋 Step 3: Deploying ECS services..."
bash "$(dirname "$0")/scripts/deploy-ecs.sh" \
  "$ENVIRONMENT" "$REGION" "$PROFILE" \
  "$BACKEND_ECR:$COMMIT_HASH" "$FRONTEND_ECR:$COMMIT_HASH" \
  "$DB_ENDPOINT" "$DB_PASSWORD" "$JWT_SECRET" \
  "$COUPON_JWT_SECRET" "$APP_URL" "$COUPONS_TABLE" \
  "$USER_POOL_ID" "$CLIENT_ID"

echo ""
echo "🎉 Deployment Complete!"
echo "================================"
echo "Application URL: $APP_URL"
echo "Admin Email:     $ADMIN_EMAIL"
echo ""
echo "📝 Next Steps:"
echo "1. Create admin user in Cognito: $USER_POOL_ID"
echo "2. Add admin to 'admin' group"
echo "3. Visit $APP_URL and log in"
echo "4. Create exam groups and exams"
echo ""
echo "📖 Full documentation: ./deploy/docs/README.md"
