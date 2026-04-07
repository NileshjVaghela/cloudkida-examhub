# CloudKida ExamHub — Deployment Guide

A complete MCQ examination platform with coupon-based exam assignment, math CAPTCHA, analytics, and multi-group exam organization.

## Features

- 📝 **MCQ Exams** — Single and multi-answer questions with auto-scoring
- 🎫 **Coupon System** — Assign exams to users with validity windows and email notifications
- 🔐 **Math CAPTCHA** — Custom SVG-based CAPTCHA (no Google dependency)
- 📊 **Analytics** — Per-user and per-exam performance dashboards
- 👥 **Exam Groups** — Organize exams in hierarchical categories
- 🔒 **Rate Limiting** — DynamoDB-based login attempt tracking with auto-unlock
- 📧 **Email Notifications** — SES-powered transactional emails
- 🌐 **HTTPS** — ALB with ACM certificate support

## Architecture

```
Internet → ALB (HTTPS) → ECS Fargate
                          ├── Frontend (Next.js 14)
                          └── Backend (Express.js + TypeScript)
                                ├── RDS MySQL (exams, questions, attempts)
                                ├── DynamoDB (coupons, login attempts)
                                └── Cognito (authentication)
```

## Prerequisites

- AWS CLI v2 configured with appropriate permissions
- Docker Desktop
- Node.js 20+ (for local development only)
- An AWS account

## Quick Deploy (15 minutes)

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/examhub.git
cd examhub

# Make scripts executable
chmod +x deploy/deploy.sh deploy/scripts/*.sh

# Deploy (will prompt for secrets)
./deploy/deploy.sh development us-east-1 default
```

The script will:
1. Deploy all AWS infrastructure via CloudFormation
2. Build and push Docker images to ECR
3. Deploy ECS services
4. Output the application URL

## Parameters

| Parameter | Required | Description |
|-----------|----------|-------------|
| DB Password | ✅ | RDS MySQL password (min 8 chars) |
| JWT Secret | ✅ | Backend JWT signing key (min 32 chars) |
| Coupon JWT Secret | ✅ | Coupon session signing key (min 32 chars) |
| CAPTCHA JWT Secret | ✅ | Math CAPTCHA signing key (min 32 chars) |
| Admin Email | ✅ | Your admin account email |
| SES From Email | ❌ | Verified SES email for sending (optional) |
| Custom Domain | ❌ | e.g., `exam.yourdomain.com` |
| ACM Certificate ARN | ❌ | Required if using custom domain |

## Post-Deployment Setup

### 1. Create Admin User

```bash
# Create admin user in Cognito
aws cognito-idp admin-create-user \
  --user-pool-id YOUR_USER_POOL_ID \
  --username admin@yourdomain.com \
  --user-attributes Name=email,Value=admin@yourdomain.com Name=email_verified,Value=true \
  --temporary-password TempPass123! \
  --region us-east-1

# Add to admin group
aws cognito-idp admin-add-user-to-group \
  --user-pool-id YOUR_USER_POOL_ID \
  --username admin@yourdomain.com \
  --group-name admin \
  --region us-east-1
```

### 2. Set Admin Password

```bash
aws cognito-idp admin-set-user-password \
  --user-pool-id YOUR_USER_POOL_ID \
  --username admin@yourdomain.com \
  --password YourSecurePassword123! \
  --permanent \
  --region us-east-1
```

### 3. Enable HTTPS (Optional)

1. Request ACM certificate: `aws acm request-certificate --domain-name exam.yourdomain.com --validation-method DNS`
2. Add DNS validation record to your domain
3. Redeploy with `CertificateArn` parameter

### 4. Enable SES (Optional)

1. Verify your domain in SES
2. Request production access
3. Redeploy with `SESFromEmail` parameter

## Custom Domain Setup

```bash
# 1. Get ALB DNS name from stack outputs
ALB_DNS=$(aws cloudformation describe-stacks --stack-name development-examhub \
  --query "Stacks[0].Outputs[?OutputKey=='ALBDNSName'].OutputValue" --output text)

# 2. Create CNAME record in your DNS:
#    exam.yourdomain.com → $ALB_DNS

# 3. Request ACM certificate
CERT_ARN=$(aws acm request-certificate \
  --domain-name exam.yourdomain.com \
  --validation-method DNS \
  --query CertificateArn --output text)

# 4. Add DNS validation record, then redeploy
./deploy/deploy.sh development us-east-1 default
# Enter CertificateArn when prompted
```

## Environment Variables Reference

### Backend

| Variable | Description |
|----------|-------------|
| `DB_HOST` | RDS endpoint |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | JWT signing key |
| `COGNITO_USER_POOL_ID` | Cognito user pool |
| `COGNITO_CLIENT_ID` | Cognito app client |
| `COUPONS_TABLE` | DynamoDB coupons table name |
| `COUPON_JWT_SECRET` | Coupon session signing key |
| `APP_URL` | Application base URL |
| `SES_FROM_EMAIL` | SES sender email (optional) |

### Frontend (build-time)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend API URL |
| `NEXT_PUBLIC_COGNITO_USER_POOL_ID` | Cognito user pool |
| `NEXT_PUBLIC_COGNITO_CLIENT_ID` | Cognito app client |
| `NEXT_PUBLIC_COGNITO_REGION` | AWS region |

## Math CAPTCHA Microservice (Optional)

The platform includes a standalone math CAPTCHA microservice. Deploy it separately:

```bash
cd captcha-service
npm install
npm test  # Run 21 unit tests

# Deploy
aws cloudformation create-stack \
  --stack-name captcha-service \
  --template-body file://template.yaml \
  --parameters ParameterKey=CaptchaJwtSecret,ParameterValue=YOUR_SECRET \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

## Cleanup

```bash
./deploy/scripts/cleanup.sh development us-east-1 default
```

⚠️ This deletes ALL resources including the database.

## Cost Estimate

| Service | Monthly Cost |
|---------|-------------|
| ECS Fargate (2 tasks) | ~$15 |
| RDS MySQL t3.micro | ~$15 |
| ALB | ~$16 |
| DynamoDB (on-demand) | ~$0 |
| ECR | ~$1 |
| CloudWatch Logs | ~$1 |
| **Total** | **~$48/month** |

*Costs vary by region and usage. Use AWS Pricing Calculator for exact estimates.*

## Security Notes

- All secrets are passed as parameters (never hardcoded)
- RDS is in private subnets with deletion protection enabled
- ECS tasks use least-privilege IAM roles
- HTTPS enforced via ALB redirect
- Math CAPTCHA prevents automated login attempts
- DynamoDB-based rate limiting with auto-unlock

## Contributing

1. Fork the repository
2. Create a feature branch
3. Follow the existing TypeScript coding style
4. Add tests for new functionality
5. Submit a pull request

## License

MIT License — see LICENSE file for details.
