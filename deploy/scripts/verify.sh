#!/bin/bash
# Post-deployment verification script
# Usage: ./verify.sh [environment] [region] [profile] [app-url]
# Example (new deployment): ./verify.sh development us-east-1 default
# Example (existing):       ./verify.sh development us-east-1 default https://dev.mcq.cloudkida.com

ENVIRONMENT="${1:-development}"
REGION="${2:-us-east-1}"
PROFILE="${3:-default}"
OVERRIDE_URL="${4:-}"  # Optional: override app URL if not using CloudFormation stack
STACK_NAME="${ENVIRONMENT}-examhub"

PASS=0; FAIL=0; WARN=0

ok()   { echo "✅ $1"; PASS=$((PASS+1)); }
fail() { echo "❌ $1"; echo "   FIX: $2"; FAIL=$((FAIL+1)); }
warn() { echo "⚠️  $1"; echo "   NOTE: $2"; WARN=$((WARN+1)); }

get_output() {
  aws cloudformation describe-stacks --stack-name $STACK_NAME \
    --profile $PROFILE --region $REGION \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text 2>/dev/null
}

echo "============================================="
echo "  ExamHub Post-Deployment Verification"
echo "  Environment: $ENVIRONMENT | Region: $REGION"
echo "============================================="
echo ""

# 1. CloudFormation Stack
echo "--- CloudFormation Stack ---"
STACK_STATUS=$(aws cloudformation describe-stacks --stack-name $STACK_NAME \
  --profile $PROFILE --region $REGION --query "Stacks[0].StackStatus" --output text 2>/dev/null)
if [ "$STACK_STATUS" = "CREATE_COMPLETE" ] || [ "$STACK_STATUS" = "UPDATE_COMPLETE" ]; then
  ok "Stack status: $STACK_STATUS"
else
  fail "Stack status: $STACK_STATUS" "Run: aws cloudformation describe-stack-events --stack-name $STACK_NAME --region $REGION"
fi

APP_URL=$(get_output ApplicationURL)
[ -n "$OVERRIDE_URL" ] && APP_URL="$OVERRIDE_URL"
[ -n "$APP_URL" ] && ok "Application URL: $APP_URL" || fail "No ApplicationURL output" "Check CloudFormation stack outputs"

# 2. Infrastructure Resources
echo ""
echo "--- Infrastructure ---"
CLUSTER=$(get_output ECSClusterName)
if [ -n "$CLUSTER" ]; then
  CLUSTER_STATUS=$(aws ecs describe-clusters --clusters $CLUSTER --profile $PROFILE --region $REGION \
    --query "clusters[0].status" --output text 2>/dev/null)
  [ "$CLUSTER_STATUS" = "ACTIVE" ] && ok "ECS Cluster: ACTIVE" || fail "ECS Cluster not active" "Check ECS console"
fi

DB_ENDPOINT=$(get_output DatabaseEndpoint)
if [ -n "$DB_ENDPOINT" ]; then
  DB_STATUS=$(aws rds describe-db-instances --db-instance-identifier "${ENVIRONMENT}-examhub-db" \
    --profile $PROFILE --region $REGION --query "DBInstances[0].DBInstanceStatus" --output text 2>/dev/null)
  [ "$DB_STATUS" = "available" ] && ok "RDS Database: available" || fail "RDS status: $DB_STATUS" "Wait for RDS to become available (~5 min)"
fi

USER_POOL_ID=$(get_output CognitoUserPoolId)
[ -n "$USER_POOL_ID" ] && ok "Cognito User Pool: $USER_POOL_ID" || fail "No Cognito User Pool" "Check CloudFormation stack"

COUPONS_TABLE=$(get_output CouponsTableName)
if [ -n "$COUPONS_TABLE" ]; then
  TABLE_STATUS=$(aws dynamodb describe-table --table-name $COUPONS_TABLE \
    --profile $PROFILE --region $REGION --query "Table.TableStatus" --output text 2>/dev/null)
  [ "$TABLE_STATUS" = "ACTIVE" ] && ok "DynamoDB Coupons table: ACTIVE" || fail "DynamoDB table: $TABLE_STATUS" "Wait for table to become active"
fi

# 3. ECS Services
echo ""
echo "--- ECS Services ---"
for SVC in "${ENVIRONMENT}-examhub-backend-svc" "${ENVIRONMENT}-examhub-frontend-svc"; do
  SVC_STATUS=$(aws ecs describe-services --cluster $CLUSTER --services $SVC \
    --profile $PROFILE --region $REGION \
    --query "services[0].{status:status,running:runningCount,desired:desiredCount}" --output json 2>/dev/null)
  STATUS=$(echo "$SVC_STATUS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('status',''))" 2>/dev/null)
  RUNNING=$(echo "$SVC_STATUS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('running',0))" 2>/dev/null)
  DESIRED=$(echo "$SVC_STATUS" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('desired',0))" 2>/dev/null)
  if [ "$STATUS" = "ACTIVE" ] && [ "$RUNNING" = "$DESIRED" ] && [ "$RUNNING" -gt 0 ]; then
    ok "$SVC: $RUNNING/$DESIRED tasks running"
  else
    fail "$SVC: $RUNNING/$DESIRED tasks (status: $STATUS)" "Check ECS service events: aws ecs describe-services --cluster $CLUSTER --services $SVC --region $REGION"
  fi
done

# 4. HTTP Endpoints
echo ""
echo "--- HTTP Endpoints ---"
if [ -n "$APP_URL" ]; then
  HTTP_CODE=$(timeout 10 curl -sk -o /dev/null -w "%{http_code}" "$APP_URL" 2>/dev/null)
  [ "$HTTP_CODE" = "200" ] && ok "Frontend: HTTP $HTTP_CODE" || fail "Frontend: HTTP $HTTP_CODE" "Check ECS frontend service logs"

  HEALTH_CODE=$(timeout 10 curl -sk -o /dev/null -w "%{http_code}" "$APP_URL/health" 2>/dev/null)
  [ "$HEALTH_CODE" = "200" ] && ok "Backend health: HTTP $HEALTH_CODE" || fail "Backend health: HTTP $HEALTH_CODE" "Check ECS backend service logs"

  # Check HTTPS redirect
  HTTP_URL="${APP_URL/https:/http:}"
  if [[ "$APP_URL" == https* ]]; then
    REDIR=$(timeout 5 curl -sk -o /dev/null -w "%{http_code}" "$HTTP_URL" 2>/dev/null)
    [ "$REDIR" = "301" ] && ok "HTTP→HTTPS redirect: 301" || warn "HTTP→HTTPS redirect: $REDIR" "Check ALB listener configuration"
  fi

  # Check API auth protection
  AUTH_CODE=$(timeout 5 curl -sk -o /dev/null -w "%{http_code}" "$APP_URL/api/v1/exams" 2>/dev/null)
  [ "$AUTH_CODE" = "401" ] && ok "API auth protection: 401 (correct)" || fail "API auth: $AUTH_CODE (expected 401)" "Check backend middleware"
fi

# 5. ECR Images
echo ""
echo "--- ECR Images ---"
for REPO in "${ENVIRONMENT}-examhub-backend" "${ENVIRONMENT}-examhub-frontend"; do
  IMG_COUNT=$(aws ecr list-images --repository-name $REPO --profile $PROFILE --region $REGION \
    --query "length(imageIds)" --output text 2>/dev/null)
  [ "$IMG_COUNT" -gt 0 ] 2>/dev/null && ok "ECR $REPO: $IMG_COUNT image(s)" || fail "ECR $REPO: no images" "Run: ./deploy/deploy.sh $ENVIRONMENT $REGION $PROFILE"
done

# 6. Cognito Configuration
echo ""
echo "--- Cognito Configuration ---"
if [ -n "$USER_POOL_ID" ]; then
  AUTO_VERIFY=$(aws cognito-idp describe-user-pool --user-pool-id $USER_POOL_ID \
    --profile $PROFILE --region $REGION \
    --query "UserPool.AutoVerifiedAttributes" --output json 2>/dev/null)
  echo "$AUTO_VERIFY" | grep -q "email" && ok "Email auto-verification: enabled" || fail "Email auto-verification: disabled" "Run: aws cognito-idp update-user-pool --user-pool-id $USER_POOL_ID --auto-verified-attributes email --region $REGION"

  ADMIN_GROUP=$(aws cognito-idp get-group --user-pool-id $USER_POOL_ID --group-name admin \
    --profile $PROFILE --region $REGION --query "Group.GroupName" --output text 2>/dev/null)
  [ "$ADMIN_GROUP" = "admin" ] && ok "Admin group: exists" || fail "Admin group: missing" "Run: aws cognito-idp create-group --user-pool-id $USER_POOL_ID --group-name admin --region $REGION"

  ADMIN_COUNT=$(aws cognito-idp list-users-in-group --user-pool-id $USER_POOL_ID --group-name admin \
    --profile $PROFILE --region $REGION --query "length(Users)" --output text 2>/dev/null)
  [ "$ADMIN_COUNT" -gt 0 ] 2>/dev/null && ok "Admin users: $ADMIN_COUNT" || warn "No admin users" "Create admin: aws cognito-idp admin-create-user --user-pool-id $USER_POOL_ID --username admin@yourdomain.com --region $REGION"
fi

# 7. SES Configuration
echo ""
echo "--- Email (SES) ---"
SES_STATUS=$(aws sesv2 get-account --profile $PROFILE --region $REGION \
  --query "{Production:ProductionAccessEnabled,Sending:SendingEnabled}" --output json 2>/dev/null)
PROD=$(echo "$SES_STATUS" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Production',''))" 2>/dev/null)
SENDING=$(echo "$SES_STATUS" | python3 -c "import sys,json; print(json.load(sys.stdin).get('Sending',''))" 2>/dev/null)
[ "$PROD" = "True" ] && ok "SES: Production access enabled" || warn "SES: Sandbox mode (50 emails/day limit)" "Request production access in AWS Console → SES → Account dashboard"
[ "$SENDING" = "True" ] && ok "SES: Sending enabled" || fail "SES: Sending disabled" "Check SES account status in AWS Console"

# 8. Summary
echo ""
echo "============================================="
echo "  Verification Summary"
echo "============================================="
echo "✅ Passed: $PASS"
[ $WARN -gt 0 ] && echo "⚠️  Warnings: $WARN"
[ $FAIL -gt 0 ] && echo "❌ Failed: $FAIL"
echo ""

if [ $FAIL -eq 0 ]; then
  echo "🎉 All checks passed! Application is ready."
  [ -n "$APP_URL" ] && echo "   Visit: $APP_URL"
else
  echo "⚠️  $FAIL check(s) failed. Follow the FIX instructions above."
  echo ""
  echo "📖 Full troubleshooting guide: ./deploy/docs/README.md"
fi

[ $FAIL -eq 0 ] && exit 0 || exit 1
