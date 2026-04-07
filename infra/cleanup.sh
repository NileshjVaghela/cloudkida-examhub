#!/bin/bash
# ============================================================
# MCQ Exam App - Complete Cleanup Script
# Deletes all 5 CloudFormation layers + orphaned resources
# Usage: ./infra/cleanup.sh [environment] [profile] [region]
# Example: ./infra/cleanup.sh development mcq-deploy us-east-1
# ============================================================

set -euo pipefail

ENV=${1:-development}
PROFILE=${2:-mcq-deploy}
REGION=${3:-us-east-1}
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text --profile $PROFILE --region $REGION)

echo "============================================"
echo "  MCQ Exam App - Cleanup"
echo "  Environment: $ENV"
echo "  Account:     $ACCOUNT_ID"
echo "  Region:      $REGION"
echo "============================================"
echo ""
read -p "⚠️  This will DELETE all resources. Continue? (yes/no): " CONFIRM
if [[ "$CONFIRM" != "yes" ]]; then
  echo "Aborted."
  exit 0
fi

delete_stack() {
  local STACK=$1
  local MAX_RETRIES=${2:-3}

  echo ""
  echo "--- Deleting: $STACK ---"

  # Check if stack exists
  STATUS=$(aws cloudformation describe-stacks --stack-name $STACK --profile $PROFILE --region $REGION --query 'Stacks[0].StackStatus' --output text 2>&1 || true)
  if [[ "$STATUS" == *"does not exist"* ]]; then
    echo "  Already gone. Skipping."
    return 0
  fi

  # Scale down ECS services before deleting Layer 4
  if [[ "$STACK" == *"ecs"* ]]; then
    echo "  Scaling down ECS services..."
    aws ecs update-service --cluster ${ENV}-mcq-cluster --service ${ENV}-mcq-backend-svc --desired-count 0 --profile $PROFILE --region $REGION --output text --query 'service.serviceName' 2>/dev/null || true
    aws ecs update-service --cluster ${ENV}-mcq-cluster --service ${ENV}-mcq-frontend-svc --desired-count 0 --profile $PROFILE --region $REGION --output text --query 'service.serviceName' 2>/dev/null || true
    echo "  Waiting 30s for tasks to drain..."
    sleep 30
  fi

  for attempt in $(seq 1 $MAX_RETRIES); do
    echo "  Attempt $attempt: Deleting..."
    aws cloudformation delete-stack --stack-name $STACK --profile $PROFILE --region $REGION 2>/dev/null || true

    # Wait up to 10 minutes
    for i in $(seq 1 40); do
      S=$(aws cloudformation describe-stacks --stack-name $STACK --profile $PROFILE --region $REGION --query 'Stacks[0].StackStatus' --output text 2>&1 || true)
      if [[ "$S" == *"does not exist"* ]]; then
        echo "  ✅ Deleted"
        return 0
      fi
      if [[ "$S" == "DELETE_FAILED" ]]; then
        FAILED=$(aws cloudformation list-stack-resources --stack-name $STACK --profile $PROFILE --region $REGION --query 'StackResourceSummaries[?ResourceStatus==`DELETE_FAILED`].LogicalResourceId' --output text 2>&1 | tr '\t' ' ')
        echo "  ⚠️  DELETE_FAILED. Retaining: $FAILED"
        aws cloudformation delete-stack --stack-name $STACK --retain-resources $FAILED --profile $PROFILE --region $REGION 2>/dev/null || true
        sleep 10
        break
      fi
      sleep 15
    done
  done

  # Final check
  S=$(aws cloudformation describe-stacks --stack-name $STACK --profile $PROFILE --region $REGION --query 'Stacks[0].StackStatus' --output text 2>&1 || true)
  if [[ "$S" == *"does not exist"* ]]; then
    echo "  ✅ Deleted"
  else
    echo "  ❌ Could not fully delete $STACK (status: $S). Manual cleanup needed."
  fi
}

cleanup_orphans() {
  echo ""
  echo "--- Cleaning orphaned resources ---"

  # Cognito User Pools
  POOL_ID=$(aws cognito-idp list-user-pools --max-results 20 --profile $PROFILE --region $REGION --query "UserPools[?starts_with(Name,\`${ENV}-mcq\`)].Id" --output text 2>/dev/null || true)
  if [[ -n "$POOL_ID" && "$POOL_ID" != "None" ]]; then
    echo "  Deleting Cognito pool: $POOL_ID"
    aws cognito-idp update-user-pool --user-pool-id $POOL_ID --deletion-protection INACTIVE --profile $PROFILE --region $REGION 2>/dev/null || true
    aws cognito-idp delete-user-pool --user-pool-id $POOL_ID --profile $PROFILE --region $REGION 2>/dev/null || true
  fi

  # RDS instances
  RDS_ID=$(aws rds describe-db-instances --profile $PROFILE --region $REGION --query "DBInstances[?starts_with(DBInstanceIdentifier,\`${ENV}-mcq\`)].DBInstanceIdentifier" --output text 2>/dev/null || true)
  if [[ -n "$RDS_ID" && "$RDS_ID" != "None" ]]; then
    echo "  Deleting RDS: $RDS_ID"
    aws rds modify-db-instance --db-instance-identifier $RDS_ID --no-deletion-protection --apply-immediately --profile $PROFILE --region $REGION 2>/dev/null || true
    sleep 5
    aws rds delete-db-instance --db-instance-identifier $RDS_ID --skip-final-snapshot --profile $PROFILE --region $REGION 2>/dev/null || true
    echo "  Waiting for RDS deletion..."
    aws rds wait db-instance-deleted --db-instance-identifier $RDS_ID --profile $PROFILE --region $REGION 2>/dev/null || true
  fi

  # DB Subnet Groups
  for SG in $(aws rds describe-db-subnet-groups --profile $PROFILE --region $REGION --query "DBSubnetGroups[?starts_with(DBSubnetGroupName,\`dev-mcq\`)].DBSubnetGroupName" --output text 2>/dev/null || true); do
    if [[ -n "$SG" && "$SG" != "None" ]]; then
      echo "  Deleting DB subnet group: $SG"
      aws rds delete-db-subnet-group --db-subnet-group-name $SG --profile $PROFILE --region $REGION 2>/dev/null || true
    fi
  done

  # S3 Buckets
  for BUCKET in $(aws s3 ls --profile $PROFILE 2>/dev/null | awk '{print $3}' | grep "${ENV}-mcq" || true); do
    echo "  Emptying and deleting S3: $BUCKET"
    aws s3 rm s3://$BUCKET --recursive --profile $PROFILE --region $REGION 2>/dev/null || true
    aws s3 rb s3://$BUCKET --profile $PROFILE --region $REGION 2>/dev/null || true
  done

  # ECR Repositories
  for REPO in $(aws ecr describe-repositories --profile $PROFILE --region $REGION --query "repositories[?starts_with(repositoryName,\`${ENV}-mcq\`)].repositoryName" --output text 2>/dev/null || true); do
    if [[ -n "$REPO" && "$REPO" != "None" ]]; then
      echo "  Deleting ECR repo: $REPO"
      aws ecr delete-repository --repository-name $REPO --force --profile $PROFILE --region $REGION 2>/dev/null || true
    fi
  done

  echo "  ✅ Orphan cleanup done"
}

# ============================================================
# Delete in reverse order (Layer 5 → 1)
# ============================================================

echo ""
echo "Deleting stacks in reverse order..."

delete_stack "dev-mcq-cicd"
delete_stack "dev-mcq-ecs"
delete_stack "dev-mcq-rds-alb"

# Clean orphaned RDS before deleting security (SGs depend on RDS ENIs being gone)
cleanup_orphans

delete_stack "dev-mcq-security"
delete_stack "dev-mcq-vpc"

echo ""
echo "============================================"
echo "  ✅ Cleanup complete!"
echo "============================================"
echo ""
echo "Remaining manual steps (if needed):"
echo "  - Delete CodeCommit repo: aws codecommit delete-repository --repository-name dev-mcq-exam-app"
echo "  - Delete IAM deploy role: aws iam delete-role-policy --role-name mcq-deploy-role --policy-name mcq-deploy-policy"
echo "                            aws iam delete-role --role-name mcq-deploy-role"
