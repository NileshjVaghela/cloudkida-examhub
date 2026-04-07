# MCQ Exam App - Infrastructure Deployment Guide

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        AWS Cloud (us-east-1)                    │
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │  CodeCommit   │───▶│  CodeBuild   │───▶│  ECR (Backend)   │  │
│  │  (Git Repo)   │    │  (Docker)    │    │  ECR (Frontend)  │  │
│  └──────┬───────┘    └──────────────┘    └────────┬─────────┘  │
│         │                                          │            │
│         ▼                                          ▼            │
│  ┌──────────────┐                    ┌─────────────────────┐   │
│  │ CodePipeline  │                    │   ECS Fargate       │   │
│  │ (Orchestrate) │───────────────────▶│   (Private Subnet)  │   │
│  └──────────────┘                    │   ┌───────┐┌──────┐ │   │
│                                      │   │Backend││Front │ │   │
│  ┌──────────────┐                    │   │:5000  ││:3000 │ │   │
│  │   Cognito     │◀──── Auth ────────│   └───┬───┘└──┬───┘ │   │
│  │  (User Pool)  │                    └───────┼──────┼─────┘   │
│  └──────────────┘                            │      │          │
│                                              ▼      │          │
│  ┌──────────────┐    ┌──────────────┐  ┌─────────┐ │          │
│  │ Secrets Mgr   │───▶│  RDS MySQL   │  │   ALB   │◀┘          │
│  │ (DB Pass,     │    │  (Private)   │  │ (Public)│            │
│  │  OpenAI Key)  │    └──────────────┘  └────┬────┘            │
│  └──────────────┘                            │                 │
│                                              ▼                 │
│                                         Internet               │
└─────────────────────────────────────────────────────────────────┘
```

## CloudFormation Stack Layers

Infrastructure is split into 5 independent layers deployed sequentially.
Each layer exports values consumed by subsequent layers via CloudFormation Exports.

| Layer | Stack Name | Template | Resources | Deploy Time |
|-------|-----------|----------|-----------|-------------|
| 1 | `dev-mcq-vpc` | `01-vpc.yaml` | VPC, 4 Subnets, IGW, NAT, Route Tables | ~2 min |
| 2 | `dev-mcq-security` | `02-security.yaml` | 3 Security Groups, Cognito, 2 Secrets, 2 ECR Repos, 2 Log Groups | ~30 sec |
| 3 | `dev-mcq-rds-alb` | `03-rds-alb.yaml` | RDS MySQL, ALB, 2 Target Groups, Listener | ~8 min |
| 4 | `dev-mcq-ecs` | `04-ecs.yaml` | ECS Cluster, 2 IAM Roles, 2 Task Defs, 2 Services | ~1 min |
| 5 | `dev-mcq-cicd` | `05-cicd.yaml` | S3 Bucket, CodeBuild, CodePipeline, EventBridge | ~2 min |

### Layer Dependency Graph

```
Layer 1 (VPC)
  └──▶ Layer 2 (Security/Auth/ECR)
         └──▶ Layer 3 (RDS + ALB)
                └──▶ Layer 4 (ECS)
                       └──▶ Layer 5 (CI/CD)
```

## Prerequisites

- AWS CLI v2 installed
- `git-remote-codecommit` installed (`pip3 install git-remote-codecommit`)
- AWS profile `mcq-deploy` configured (assumes `mcq-deploy-role`)
- CodeCommit repo `dev-mcq-exam-app` created with code pushed to `main`

## Deployment Commands

### Deploy All Layers

```bash
PROFILE=mcq-deploy
REGION=us-east-1
ENV=development

# Layer 1: VPC
aws cloudformation create-stack \
  --stack-name dev-mcq-vpc \
  --template-body file://infra/01-vpc.yaml \
  --parameters ParameterKey=Environment,ParameterValue=$ENV \
  --profile $PROFILE --region $REGION

aws cloudformation wait stack-create-complete --stack-name dev-mcq-vpc \
  --profile $PROFILE --region $REGION

# Layer 2: Security, Cognito, ECR, Secrets
aws cloudformation create-stack \
  --stack-name dev-mcq-security \
  --template-body file://infra/02-security.yaml \
  --parameters \
    ParameterKey=Environment,ParameterValue=$ENV \
    ParameterKey=DBPassword,ParameterValue=<your-db-password> \
    ParameterKey=OpenAIAPIKey,ParameterValue=<your-openai-key-or-empty> \
  --profile $PROFILE --region $REGION

aws cloudformation wait stack-create-complete --stack-name dev-mcq-security \
  --profile $PROFILE --region $REGION

# Layer 3: RDS + ALB
aws cloudformation create-stack \
  --stack-name dev-mcq-rds-alb \
  --template-body file://infra/03-rds-alb.yaml \
  --parameters \
    ParameterKey=Environment,ParameterValue=$ENV \
    ParameterKey=DBPassword,ParameterValue=<your-db-password> \
  --profile $PROFILE --region $REGION

aws cloudformation wait stack-create-complete --stack-name dev-mcq-rds-alb \
  --profile $PROFILE --region $REGION

# Layer 4: ECS
aws cloudformation create-stack \
  --stack-name dev-mcq-ecs \
  --template-body file://infra/04-ecs.yaml \
  --parameters ParameterKey=Environment,ParameterValue=$ENV \
  --capabilities CAPABILITY_NAMED_IAM \
  --profile $PROFILE --region $REGION

aws cloudformation wait stack-create-complete --stack-name dev-mcq-ecs \
  --profile $PROFILE --region $REGION

# Layer 5: CI/CD
aws cloudformation create-stack \
  --stack-name dev-mcq-cicd \
  --template-body file://infra/05-cicd.yaml \
  --parameters ParameterKey=Environment,ParameterValue=$ENV \
  --capabilities CAPABILITY_NAMED_IAM \
  --profile $PROFILE --region $REGION

aws cloudformation wait stack-create-complete --stack-name dev-mcq-cicd \
  --profile $PROFILE --region $REGION
```

### Post-Deploy: Scale Up ECS Services

After the first pipeline run pushes Docker images to ECR:

```bash
aws ecs update-service --cluster development-mcq-cluster \
  --service development-mcq-backend-svc --desired-count 1 \
  --profile $PROFILE --region $REGION

aws ecs update-service --cluster development-mcq-cluster \
  --service development-mcq-frontend-svc --desired-count 1 \
  --profile $PROFILE --region $REGION
```

### Post-Deploy: Create Admin User in Cognito

```bash
POOL_ID=$(aws cloudformation describe-stacks --stack-name dev-mcq-security \
  --query 'Stacks[0].Outputs[?OutputKey==`CognitoUserPoolId`].OutputValue' \
  --output text --profile $PROFILE --region $REGION)

aws cognito-idp admin-create-user \
  --user-pool-id $POOL_ID \
  --username admin@mcqapp.dev \
  --user-attributes Name=email,Value=admin@mcqapp.dev Name=email_verified,Value=true \
  --temporary-password 'TempPass1!' \
  --message-action SUPPRESS \
  --profile $PROFILE --region $REGION

aws cognito-idp admin-add-user-to-group \
  --user-pool-id $POOL_ID \
  --username admin@mcqapp.dev \
  --group-name admin \
  --profile $PROFILE --region $REGION

aws cognito-idp admin-set-user-password \
  --user-pool-id $POOL_ID \
  --username admin@mcqapp.dev \
  --password '<permanent-password>' \
  --permanent \
  --profile $PROFILE --region $REGION
```

## Teardown (Reverse Order)

```bash
# Layer 5
aws cloudformation delete-stack --stack-name dev-mcq-cicd \
  --profile $PROFILE --region $REGION
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-cicd \
  --profile $PROFILE --region $REGION

# Layer 4
aws cloudformation delete-stack --stack-name dev-mcq-ecs \
  --profile $PROFILE --region $REGION
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-ecs \
  --profile $PROFILE --region $REGION

# Layer 3 (RDS takes ~5 min to delete)
aws cloudformation delete-stack --stack-name dev-mcq-rds-alb \
  --profile $PROFILE --region $REGION
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-rds-alb \
  --profile $PROFILE --region $REGION

# Layer 2 - Empty S3 bucket first, then delete
aws s3 rm s3://development-mcq-artifacts-$(aws sts get-caller-identity --query Account --output text) \
  --recursive --profile $PROFILE --region $REGION
aws cloudformation delete-stack --stack-name dev-mcq-security \
  --profile $PROFILE --region $REGION
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-security \
  --profile $PROFILE --region $REGION

# Layer 1
aws cloudformation delete-stack --stack-name dev-mcq-vpc \
  --profile $PROFILE --region $REGION
aws cloudformation wait stack-delete-complete --stack-name dev-mcq-vpc \
  --profile $PROFILE --region $REGION
```

## Security Best Practices Applied

| Practice | Implementation |
|----------|---------------|
| Secrets in Secrets Manager | DB password and OpenAI key stored in Secrets Manager, injected via ECS `Secrets` |
| Private subnets for compute | ECS tasks and RDS run in private subnets, only ALB is public |
| NAT Gateway for outbound | Private subnet tasks reach internet via NAT (ECR pulls, Cognito calls) |
| Least-privilege IAM | Each role has scoped policies — ECS task role, execution role, CodeBuild, CodePipeline |
| SRP authentication | Cognito client uses SRP auth only (no plaintext password flow) |
| ECR scan-on-push | Container images scanned for vulnerabilities on every push |
| S3 encryption + public block | Artifact bucket encrypted with AES256, all public access blocked |
| Security groups layered | ALB → ECS → RDS, each only allows traffic from the previous layer |
| Drop invalid headers | ALB configured to drop malformed HTTP headers |
| Deployment circuit breaker | ECS auto-rolls back failed deployments |

## Cost Optimization

| Optimization | Detail |
|-------------|--------|
| FARGATE_SPOT | 80% of tasks use Spot (4:1 weight ratio), ~70% cheaper |
| db.t3.micro | Smallest RDS instance, free-tier eligible |
| ECR lifecycle | Untagged images expire after 7 days |
| S3 lifecycle | Pipeline artifacts expire after 30 days |
| Log retention | 14-day retention on CloudWatch Logs |
| Single NAT | One NAT Gateway (sufficient for dev, add second for prod HA) |
| DesiredCount=0 | Services start at 0, no cost until first deploy |

## CI/CD Pipeline Flow

```
git push main ──▶ EventBridge ──▶ CodePipeline
                                      │
                                 ┌────▼────┐
                                 │  Source  │  Pull from CodeCommit
                                 └────┬────┘
                                      │
                                 ┌────▼────┐
                                 │  Build   │  Docker build + push to ECR
                                 │(CodeBuild│  (backend + frontend)
                                 └────┬────┘
                                      │
                                 ┌────▼────────┐
                                 │Deploy Backend│  Update ECS task definition
                                 └────┬────────┘  + rolling deployment
                                      │
                                 ┌────▼─────────┐
                                 │Deploy Frontend│  Same for frontend
                                 └──────────────┘
```

## Key Outputs

After deployment, retrieve key values:

```bash
# Application URL
aws cloudformation describe-stacks --stack-name dev-mcq-rds-alb \
  --query 'Stacks[0].Outputs[?OutputKey==`ALBDnsName`].OutputValue' --output text

# Cognito User Pool ID
aws cloudformation describe-stacks --stack-name dev-mcq-security \
  --query 'Stacks[0].Outputs[?OutputKey==`CognitoUserPoolId`].OutputValue' --output text

# Cognito Client ID
aws cloudformation describe-stacks --stack-name dev-mcq-security \
  --query 'Stacks[0].Outputs[?OutputKey==`CognitoClientId`].OutputValue' --output text

# Database Endpoint
aws cloudformation describe-stacks --stack-name dev-mcq-rds-alb \
  --query 'Stacks[0].Outputs[?OutputKey==`DatabaseEndpoint`].OutputValue' --output text
```

## Troubleshooting

### Pipeline Build Fails
```bash
# Get latest build logs
BUILD_ID=$(aws codebuild list-builds-for-project --project-name development-mcq-build \
  --query 'ids[0]' --output text --profile mcq-deploy --region us-east-1)
STREAM=$(echo $BUILD_ID | cut -d: -f2)
aws logs get-log-events --log-group-name /aws/codebuild/development-mcq-build \
  --log-stream-name $STREAM --query 'events[].message' --output text | grep -i error
```

### ECS Tasks Not Starting
```bash
# Check service events
aws ecs describe-services --cluster development-mcq-cluster \
  --services development-mcq-backend-svc \
  --query 'services[0].events[0:5]' --output table

# Check stopped task reason
TASK=$(aws ecs list-tasks --cluster development-mcq-cluster \
  --desired-status STOPPED --query 'taskArns[0]' --output text)
aws ecs describe-tasks --cluster development-mcq-cluster \
  --tasks $TASK --query 'tasks[0].stoppedReason'
```

### ECS Exec into Running Container
```bash
TASK=$(aws ecs list-tasks --cluster development-mcq-cluster \
  --service-name development-mcq-backend-svc --query 'taskArns[0]' --output text)
aws ecs execute-command --cluster development-mcq-cluster \
  --task $TASK --container backend --interactive --command /bin/sh
```

### Check Application Logs
```bash
aws logs tail /ecs/development-mcq-backend --follow --profile mcq-deploy --region us-east-1
aws logs tail /ecs/development-mcq-frontend --follow --profile mcq-deploy --region us-east-1
```
