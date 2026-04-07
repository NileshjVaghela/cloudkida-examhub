# MCQ Exam App - Cleanup Guide

## Quick Cleanup (Automated)

```bash
cd infra
./cleanup.sh development mcq-deploy us-east-1
```

The script will:
1. Ask for confirmation before proceeding
2. Scale down ECS services to 0 (drain tasks)
3. Delete stacks in reverse order (Layer 5 → 1)
4. Auto-retry with `--retain-resources` on DELETE_FAILED
5. Clean orphaned resources (Cognito, RDS, S3, ECR, DB subnet groups)

## Manual Cleanup (Step by Step)

If the script fails or you prefer manual control, follow these steps in order.

### Step 1: Scale Down ECS

```bash
aws ecs update-service --cluster development-mcq-cluster \
  --service development-mcq-backend-svc --desired-count 0 \
  --profile mcq-deploy --region us-east-1

aws ecs update-service --cluster development-mcq-cluster \
  --service development-mcq-frontend-svc --desired-count 0 \
  --profile mcq-deploy --region us-east-1

# Wait 30 seconds for tasks to stop
sleep 30
```

### Step 2: Delete Stacks (Reverse Order)

```bash
# Layer 5: CI/CD
aws cloudformation delete-stack --stack-name dev-mcq-cicd \
  --profile mcq-deploy --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-cicd \
  --profile mcq-deploy --region us-east-1

# Layer 4: ECS
aws cloudformation delete-stack --stack-name dev-mcq-ecs \
  --profile mcq-deploy --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-ecs \
  --profile mcq-deploy --region us-east-1

# Layer 3: RDS + ALB (~5 min for RDS)
aws cloudformation delete-stack --stack-name dev-mcq-rds-alb \
  --profile mcq-deploy --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-rds-alb \
  --profile mcq-deploy --region us-east-1

# Layer 2: Security (empty S3 buckets first)
aws s3 rm s3://development-mcq-artifacts-YOUR_ACCOUNT_ID --recursive \
  --profile mcq-deploy --region us-east-1
aws cloudformation delete-stack --stack-name dev-mcq-security \
  --profile mcq-deploy --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-security \
  --profile mcq-deploy --region us-east-1

# Layer 1: VPC
aws cloudformation delete-stack --stack-name dev-mcq-vpc \
  --profile mcq-deploy --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-vpc \
  --profile mcq-deploy --region us-east-1
```

### Step 3: Delete CodeCommit Repo (Optional)

```bash
aws codecommit delete-repository --repository-name dev-mcq-exam-app \
  --profile mcq-deploy --region us-east-1
```

### Step 4: Delete Deploy Role (Optional)

```bash
aws iam delete-role-policy --role-name mcq-deploy-role \
  --policy-name mcq-deploy-policy --profile YOUR_AWS_PROFILE

aws iam delete-role --role-name mcq-deploy-role --profile YOUR_AWS_PROFILE

aws iam delete-user-policy --user-name ai-admin \
  --policy-name assume-mcq-deploy-role --profile YOUR_AWS_PROFILE
```

## Handling DELETE_FAILED

If a stack gets stuck in `DELETE_FAILED`:

```bash
# Find which resources failed
aws cloudformation list-stack-resources --stack-name <stack-name> \
  --query 'StackResourceSummaries[?ResourceStatus==`DELETE_FAILED`].[LogicalResourceId,ResourceType]' \
  --output table --profile mcq-deploy --region us-east-1

# Force delete by retaining stuck resources
aws cloudformation delete-stack --stack-name <stack-name> \
  --retain-resources Resource1 Resource2 \
  --profile mcq-deploy --region us-east-1
```

### Common Stuck Resources and Fixes

| Resource | Reason | Fix |
|----------|--------|-----|
| RDS Instance | Deletion protection enabled | `aws rds modify-db-instance --db-instance-identifier <id> --no-deletion-protection --apply-immediately` then `aws rds delete-db-instance --db-instance-identifier <id> --skip-final-snapshot` |
| Cognito User Pool | Deletion protection enabled | `aws cognito-idp update-user-pool --user-pool-id <id> --deletion-protection INACTIVE` then `aws cognito-idp delete-user-pool --user-pool-id <id>` |
| S3 Bucket | Not empty | `aws s3 rm s3://<bucket> --recursive` then `aws s3 rb s3://<bucket>` |
| ECR Repository | Contains images | `aws ecr delete-repository --repository-name <name> --force` |
| Security Group | Referenced by other resource | Delete the referencing resource first (ECS service, ALB, RDS) |
| DB Subnet Group | RDS instance still exists | Delete the RDS instance first |
| VPC | Subnets/SGs/NAT still exist | Delete all child resources first |

## Verify Cleanup

After cleanup, verify no resources remain:

```bash
echo "=== Stacks ==="
aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE \
  --query 'StackSummaries[?starts_with(StackName,`dev-mcq`)].StackName' \
  --output text --profile mcq-deploy --region us-east-1

echo "=== Cognito ==="
aws cognito-idp list-user-pools --max-results 10 \
  --query 'UserPools[?starts_with(Name,`development-mcq`)].Name' \
  --output text --profile mcq-deploy --region us-east-1

echo "=== RDS ==="
aws rds describe-db-instances \
  --query 'DBInstances[?starts_with(DBInstanceIdentifier,`development-mcq`)].DBInstanceIdentifier' \
  --output text --profile mcq-deploy --region us-east-1

echo "=== ECR ==="
aws ecr describe-repositories \
  --query 'repositories[?starts_with(repositoryName,`development-mcq`)].repositoryName' \
  --output text --profile mcq-deploy --region us-east-1

echo "=== S3 ==="
aws s3 ls --profile mcq-deploy 2>/dev/null | grep development-mcq || echo "none"

echo "=== VPCs ==="
aws ec2 describe-vpcs --filters "Name=tag:Name,Values=development-mcq-*" \
  --query 'Vpcs[].VpcId' --output text --profile mcq-deploy --region us-east-1
```

All commands should return empty results if cleanup was successful.
