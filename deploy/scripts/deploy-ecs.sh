#!/bin/bash
# ECS task definition registration and service deployment
# Called by deploy.sh — not intended to be run directly

ENVIRONMENT=$1; REGION=$2; PROFILE=$3
BACKEND_IMAGE=$4; FRONTEND_IMAGE=$5
DB_ENDPOINT=$6; DB_PASSWORD=$7; JWT_SECRET=$8
COUPON_JWT_SECRET=$9; APP_URL=${10}; COUPONS_TABLE=${11}
USER_POOL_ID=${12}; CLIENT_ID=${13}

STACK_NAME="${ENVIRONMENT}-examhub"
CLUSTER="${ENVIRONMENT}-examhub-cluster"
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --profile $PROFILE --query Account --output text)

get_output() {
  aws cloudformation describe-stacks --stack-name $STACK_NAME \
    --profile $PROFILE --region $REGION \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

EXEC_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/${ENVIRONMENT}-examhub-ecs-exec-role"
TASK_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/${ENVIRONMENT}-examhub-ecs-task-role"
BE_LOG_GROUP="/ecs/${ENVIRONMENT}-examhub-backend"
FE_LOG_GROUP="/ecs/${ENVIRONMENT}-examhub-frontend"

# Register backend task definition
BACKEND_TD=$(aws ecs register-task-definition \
  --family "${ENVIRONMENT}-examhub-backend" \
  --network-mode awsvpc \
  --requires-compatibilities FARGATE \
  --cpu 256 --memory 512 \
  --execution-role-arn $EXEC_ROLE_ARN \
  --task-role-arn $TASK_ROLE_ARN \
  --container-definitions "[{
    \"name\":\"backend\",
    \"image\":\"$BACKEND_IMAGE\",
    \"portMappings\":[{\"containerPort\":5000}],
    \"environment\":[
      {\"name\":\"NODE_ENV\",\"value\":\"$ENVIRONMENT\"},
      {\"name\":\"PORT\",\"value\":\"5000\"},
      {\"name\":\"DB_HOST\",\"value\":\"$DB_ENDPOINT\"},
      {\"name\":\"DB_PORT\",\"value\":\"3306\"},
      {\"name\":\"DB_USER\",\"value\":\"mcq_user\"},
      {\"name\":\"DB_PASSWORD\",\"value\":\"$DB_PASSWORD\"},
      {\"name\":\"DB_NAME\",\"value\":\"mcq_exam_db\"},
      {\"name\":\"JWT_SECRET\",\"value\":\"$JWT_SECRET\"},
      {\"name\":\"JWT_EXPIRES_IN\",\"value\":\"24h\"},
      {\"name\":\"COGNITO_USER_POOL_ID\",\"value\":\"$USER_POOL_ID\"},
      {\"name\":\"COGNITO_CLIENT_ID\",\"value\":\"$CLIENT_ID\"},
      {\"name\":\"COGNITO_REGION\",\"value\":\"$REGION\"},
      {\"name\":\"COUPONS_TABLE\",\"value\":\"$COUPONS_TABLE\"},
      {\"name\":\"COUPON_JWT_SECRET\",\"value\":\"$COUPON_JWT_SECRET\"},
      {\"name\":\"APP_URL\",\"value\":\"$APP_URL\"},
      {\"name\":\"AWS_REGION\",\"value\":\"$REGION\"},
      {\"name\":\"CORS_ORIGIN\",\"value\":\"$APP_URL\"}
    ],
    \"logConfiguration\":{
      \"logDriver\":\"awslogs\",
      \"options\":{
        \"awslogs-group\":\"$BE_LOG_GROUP\",
        \"awslogs-region\":\"$REGION\",
        \"awslogs-stream-prefix\":\"ecs\"
      }
    },
    \"healthCheck\":{
      \"command\":[\"CMD-SHELL\",\"curl -f http://localhost:5000/health || exit 1\"],
      \"interval\":30,\"timeout\":5,\"retries\":3
    }
  }]" \
  --profile $PROFILE --region $REGION \
  --query "taskDefinition.taskDefinitionArn" --output text)

echo "✅ Backend task definition: $BACKEND_TD"

# Register frontend task definition
FRONTEND_TD=$(aws ecs register-task-definition \
  --family "${ENVIRONMENT}-examhub-frontend" \
  --network-mode awsvpc \
  --requires-compatibilities FARGATE \
  --cpu 256 --memory 512 \
  --execution-role-arn $EXEC_ROLE_ARN \
  --container-definitions "[{
    \"name\":\"frontend\",
    \"image\":\"$FRONTEND_IMAGE\",
    \"portMappings\":[{\"containerPort\":3000}],
    \"environment\":[
      {\"name\":\"NODE_ENV\",\"value\":\"$ENVIRONMENT\"}
    ],
    \"logConfiguration\":{
      \"logDriver\":\"awslogs\",
      \"options\":{
        \"awslogs-group\":\"$FE_LOG_GROUP\",
        \"awslogs-region\":\"$REGION\",
        \"awslogs-stream-prefix\":\"ecs\"
      }
    }
  }]" \
  --profile $PROFILE --region $REGION \
  --query "taskDefinition.taskDefinitionArn" --output text)

echo "✅ Frontend task definition: $FRONTEND_TD"

# Get subnet and security group from stack
SUBNET1=$(aws cloudformation describe-stack-resources --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION \
  --query "StackResources[?LogicalResourceId=='PublicSubnet1'].PhysicalResourceId" --output text)
ECS_SG=$(aws cloudformation describe-stack-resources --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION \
  --query "StackResources[?LogicalResourceId=='ECSSecurityGroup'].PhysicalResourceId" --output text)
BE_TG=$(aws cloudformation describe-stack-resources --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION \
  --query "StackResources[?LogicalResourceId=='BackendTargetGroup'].PhysicalResourceId" --output text)
FE_TG=$(aws cloudformation describe-stack-resources --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION \
  --query "StackResources[?LogicalResourceId=='FrontendTargetGroup'].PhysicalResourceId" --output text)

NETWORK_CONFIG="{\"awsvpcConfiguration\":{\"subnets\":[\"$SUBNET1\"],\"securityGroups\":[\"$ECS_SG\"],\"assignPublicIp\":\"ENABLED\"}}"

# Create or update backend service
if aws ecs describe-services --cluster $CLUSTER --services "${ENVIRONMENT}-examhub-backend-svc" \
   --profile $PROFILE --region $REGION --query "services[0].status" --output text 2>/dev/null | grep -q ACTIVE; then
  aws ecs update-service --cluster $CLUSTER --service "${ENVIRONMENT}-examhub-backend-svc" \
    --task-definition $BACKEND_TD --force-new-deployment \
    --profile $PROFILE --region $REGION --output text --query "service.serviceName" >/dev/null
else
  aws ecs create-service --cluster $CLUSTER --service-name "${ENVIRONMENT}-examhub-backend-svc" \
    --task-definition $BACKEND_TD --desired-count 1 --launch-type FARGATE \
    --network-configuration "$NETWORK_CONFIG" \
    --load-balancers "[{\"containerName\":\"backend\",\"containerPort\":5000,\"targetGroupArn\":\"$BE_TG\"}]" \
    --health-check-grace-period-seconds 120 \
    --profile $PROFILE --region $REGION --output text --query "service.serviceName" >/dev/null
fi
echo "✅ Backend service deployed"

# Create or update frontend service
if aws ecs describe-services --cluster $CLUSTER --services "${ENVIRONMENT}-examhub-frontend-svc" \
   --profile $PROFILE --region $REGION --query "services[0].status" --output text 2>/dev/null | grep -q ACTIVE; then
  aws ecs update-service --cluster $CLUSTER --service "${ENVIRONMENT}-examhub-frontend-svc" \
    --task-definition $FRONTEND_TD --force-new-deployment \
    --profile $PROFILE --region $REGION --output text --query "service.serviceName" >/dev/null
else
  aws ecs create-service --cluster $CLUSTER --service-name "${ENVIRONMENT}-examhub-frontend-svc" \
    --task-definition $FRONTEND_TD --desired-count 1 --launch-type FARGATE \
    --network-configuration "$NETWORK_CONFIG" \
    --load-balancers "[{\"containerName\":\"frontend\",\"containerPort\":3000,\"targetGroupArn\":\"$FE_TG\"}]" \
    --health-check-grace-period-seconds 120 \
    --profile $PROFILE --region $REGION --output text --query "service.serviceName" >/dev/null
fi
echo "✅ Frontend service deployed"

echo "⏳ Waiting for services to stabilize..."
aws ecs wait services-stable --cluster $CLUSTER \
  --services "${ENVIRONMENT}-examhub-backend-svc" "${ENVIRONMENT}-examhub-frontend-svc" \
  --profile $PROFILE --region $REGION
echo "✅ Services stable"
