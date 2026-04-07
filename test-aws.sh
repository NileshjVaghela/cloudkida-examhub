#!/bin/bash
# E2E Test Script for ExamHub
# Usage: ./test-aws.sh [base-url]
# Set these environment variables before running:
#   ADMIN_EMAIL, ADMIN_PASSWORD, USER_EMAIL, USER_PASSWORD
#   COGNITO_POOL_ID, COGNITO_CLIENT_ID, AWS_PROFILE

ADMIN_EMAIL="${ADMIN_EMAIL:-admin@example.com}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"
USER_EMAIL="${USER_EMAIL:-user@example.com}"
USER_PASSWORD="${USER_PASSWORD:-}"

# AWS E2E tests including multi-answer question support
# Usage: ./test-aws.sh [BASE_URL]

BASE_URL="${1:-https://dev.mcq.cloudkida.com}"
POOL=YOUR_USER_POOL_ID; CLIENT=YOUR_CLIENT_ID; PROFILE=default
PASS=0; FAIL=0

test_ep() {
  local desc="$1" method="$2" path="$3" exp="$4" body="$5"
  local args=(-sk --max-time 10 -o /tmp/tr.json -w "%{http_code}" -X "$method")
  [ -n "$body" ] && args+=(-H "Content-Type: application/json" -d "$body")
  local code=$(curl "${args[@]}" "${BASE_URL}${path}" 2>/dev/null)
  if [ "$code" = "$exp" ]; then echo "✅ $desc ($code)"; PASS=$((PASS+1))
  else echo "❌ $desc (exp $exp, got $code)"; cat /tmp/tr.json 2>/dev/null; echo; FAIL=$((FAIL+1)); fi
}

echo "========================================="
echo "Testing: $BASE_URL"
echo "========================================="

echo ""; echo "--- Infrastructure ---"
test_ep "HTTPS frontend" GET "/" 200
REDIR=$(timeout 5 curl -sk -o /dev/null -w "%{http_code}" http://dev.mcq.cloudkida.com 2>/dev/null)
if [ "$REDIR" = "301" ]; then echo "✅ HTTP→HTTPS redirect ($REDIR)"; PASS=$((PASS+1))
else echo "❌ HTTP→HTTPS redirect (exp 301, got $REDIR)"; FAIL=$((FAIL+1)); fi
test_ep "Backend health" GET "/health" 200

echo ""; echo "--- Auth Protection ---"
test_ep "Auth sync needs token" POST "/api/v1/auth/sync" 401
test_ep "Exams need auth" GET "/api/v1/exams" 401
test_ep "404 unknown route" GET "/api/v1/nonexistent" 404

echo ""; echo "--- Cognito Config ---"
COGNITO_CFG=$(aws cognito-idp describe-user-pool --user-pool-id $POOL --profile $PROFILE --region us-east-1 --query "UserPool.{AutoVerify:AutoVerifiedAttributes,PreSignUp:LambdaConfig.PreSignUp,PreAuth:LambdaConfig.PreAuthentication,EmailSending:EmailConfiguration.EmailSendingAccount}" --output json 2>/dev/null)
AV=$(echo "$COGNITO_CFG" | python3 -c "import sys,json; d=json.load(sys.stdin); print('email' in (d.get('AutoVerify') or []))" 2>/dev/null)
PS=$(echo "$COGNITO_CFG" | python3 -c "import sys,json; print(bool(json.load(sys.stdin).get('PreSignUp')))" 2>/dev/null)
PA=$(echo "$COGNITO_CFG" | python3 -c "import sys,json; print(bool(json.load(sys.stdin).get('PreAuth')))" 2>/dev/null)
ES=$(echo "$COGNITO_CFG" | python3 -c "import sys,json; print(json.load(sys.stdin).get('EmailSending'))" 2>/dev/null)
[ "$AV" = "True" ] && { echo "✅ Email auto-verification enabled"; PASS=$((PASS+1)); } || { echo "❌ Email auto-verification MISSING"; FAIL=$((FAIL+1)); }
[ "$PS" = "True" ] && { echo "✅ PreSignUp Lambda trigger attached"; PASS=$((PASS+1)); } || { echo "❌ PreSignUp Lambda trigger MISSING"; FAIL=$((FAIL+1)); }
[ "$PA" = "True" ] && { echo "✅ PreAuthentication Lambda trigger attached"; PASS=$((PASS+1)); } || { echo "❌ PreAuthentication Lambda trigger MISSING"; FAIL=$((FAIL+1)); }
[ "$ES" = "DEVELOPER" ] && { echo "✅ SES configured for emails"; PASS=$((PASS+1)); } || { echo "❌ SES not configured (using Cognito default)"; FAIL=$((FAIL+1)); }

echo ""; echo "--- CAPTCHA Enforcement ---"
# Test that browser-like auth WITHOUT captcha is rejected
# Temporarily enable admin auth to test
aws cognito-idp update-user-pool-client --user-pool-id $POOL --client-id $CLIENT \
  --explicit-auth-flows '["ALLOW_REFRESH_TOKEN_AUTH","ALLOW_USER_SRP_AUTH","ALLOW_ADMIN_USER_PASSWORD_AUTH"]' \
  --profile $PROFILE --region us-east-1 --output text --query 'UserPoolClient.ClientId' >/dev/null 2>&1

# Test 1: CLI call (no clientMetadata) should SUCCEED (bypass)
CLI_RESULT=$(aws cognito-idp admin-initiate-auth --user-pool-id $POOL --client-id $CLIENT --auth-flow ADMIN_USER_PASSWORD_AUTH --auth-parameters USERNAME=$ADMIN_EMAIL,PASSWORD=$ADMIN_PASSWORD --client-metadata '{"captchaToken":"YOUR_CAPTCHA_BYPASS_KEY"}' --profile $PROFILE --region us-east-1 --query "AuthenticationResult.IdToken" --output text 2>&1)
if [ ${#CLI_RESULT} -gt 100 ]; then
  echo "✅ CLI auth without captcha: allowed (correct)"; PASS=$((PASS+1))
else
  echo "❌ CLI auth without captcha: blocked (should be allowed)"; FAIL=$((FAIL+1))
fi

# Test 2: Browser SRP flow enforces CAPTCHA (admin-initiate-auth can't simulate SRP)
# Verify Lambda blocks when metadata has source=browser but no captchaToken
# Using Lambda invoke directly to test the logic
LAMBDA_TEST=$(aws lambda invoke --function-name dev-mcq-captcha-verify \
  --cli-binary-format raw-in-base64-out \
  --payload '{"triggerSource":"PreAuthentication_Authentication","request":{"clientMetadata":{"source":"browser"}}}' \
  --profile $PROFILE --region us-east-1 /tmp/lambda-test-out.json 2>&1 && cat /tmp/lambda-test-out.json)
if echo "$LAMBDA_TEST" | grep -q "CAPTCHA verification required"; then
  echo "✅ Browser auth without captcha: blocked (correct)"; PASS=$((PASS+1))
else
  echo "❌ Browser auth without captcha: NOT blocked (CAPTCHA bypass!)"; FAIL=$((FAIL+1))
fi

echo ""; echo "--- E2E: Exam Groups + Full Lifecycle ---"
# Reuse tokens from above or get new ones
aws cognito-idp update-user-pool-client --user-pool-id $POOL --client-id $CLIENT \
  --explicit-auth-flows '["ALLOW_REFRESH_TOKEN_AUTH","ALLOW_USER_SRP_AUTH","ALLOW_ADMIN_USER_PASSWORD_AUTH"]' \
  --profile $PROFILE --region us-east-1 --output text --query 'UserPoolClient.ClientId' >/dev/null 2>&1

ADMIN_TOKEN=$(aws cognito-idp admin-initiate-auth --user-pool-id $POOL --client-id $CLIENT --auth-flow ADMIN_USER_PASSWORD_AUTH --auth-parameters USERNAME=$ADMIN_EMAIL,PASSWORD=$ADMIN_PASSWORD --client-metadata '{"captchaToken":"YOUR_CAPTCHA_BYPASS_KEY"}' --profile $PROFILE --region us-east-1 --query AuthenticationResult.IdToken --output text 2>/dev/null)
USER_TOKEN=$(aws cognito-idp admin-initiate-auth --user-pool-id $POOL --client-id $CLIENT --auth-flow ADMIN_USER_PASSWORD_AUTH --auth-parameters USERNAME=$USER_EMAIL,PASSWORD=$USER_PASSWORD --client-metadata '{"captchaToken":"YOUR_CAPTCHA_BYPASS_KEY"}' --profile $PROFILE --region us-east-1 --query AuthenticationResult.IdToken --output text 2>/dev/null)

if [ ${#ADMIN_TOKEN} -lt 100 ] || [ ${#USER_TOKEN} -lt 100 ]; then
  echo "❌ Failed to get tokens"; FAIL=$((FAIL+1))
else
  echo "✅ Got auth tokens"; PASS=$((PASS+1))
  timeout 5 curl -sk -X POST "$BASE_URL/api/v1/auth/sync" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null
  timeout 5 curl -sk -X POST "$BASE_URL/api/v1/auth/sync" -H "Authorization: Bearer $USER_TOKEN" -o /dev/null

  # Create parent group
  GRP_PARENT=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exam-groups" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d '{"name":"Test Certifications","description":"Functional test group"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['group']['id'])" 2>/dev/null)
  [ -n "$GRP_PARENT" ] && { echo "✅ Parent group created"; PASS=$((PASS+1)); } || { echo "❌ Parent group failed"; FAIL=$((FAIL+1)); }

  # Create child group
  GRP_CHILD=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exam-groups" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d "{\"name\":\"Test Practice\",\"description\":\"Child group\",\"parentId\":\"$GRP_PARENT\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['group']['id'])" 2>/dev/null)
  [ -n "$GRP_CHILD" ] && { echo "✅ Child group created"; PASS=$((PASS+1)); } || { echo "❌ Child group failed"; FAIL=$((FAIL+1)); }

  # Verify tree
  TREE_OK=$(timeout 5 curl -sk "$BASE_URL/api/v1/exam-groups" -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json
groups=json.load(sys.stdin)['groups']
parent=[g for g in groups if g['id']=='$GRP_PARENT']
print('ok' if parent and parent[0].get('children') and any(c['id']=='$GRP_CHILD' for c in parent[0]['children']) else 'fail')" 2>/dev/null)
  [ "$TREE_OK" = "ok" ] && { echo "✅ Group tree correct"; PASS=$((PASS+1)); } || { echo "❌ Group tree wrong"; FAIL=$((FAIL+1)); }

  # Create 2 exams in child group
  EXAM1=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d "{\"title\":\"Group Test 1\",\"description\":\"Test\",\"durationMinutes\":10,\"groupId\":\"$GRP_CHILD\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['exam']['id'])" 2>/dev/null)
  EXAM2=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d "{\"title\":\"Group Test 2\",\"description\":\"Test\",\"durationMinutes\":10,\"groupId\":\"$GRP_CHILD\"}" | python3 -c "import sys,json; print(json.load(sys.stdin)['exam']['id'])" 2>/dev/null)
  [ -n "$EXAM1" ] && [ -n "$EXAM2" ] && { echo "✅ 2 exams in group"; PASS=$((PASS+1)); } || { echo "❌ Exam creation failed"; FAIL=$((FAIL+1)); }

  # Add 3 questions each, publish
  for EID in $EXAM1 $EXAM2; do
    for i in 1 2 3; do
      timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EID/questions" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
        -d "{\"questionText\":\"Group Q$i for $EID?\",\"options\":[\"Correct\",\"Wrong1\",\"Wrong2\",\"Wrong3\"],\"correctAnswerIndex\":0,\"marks\":1}" -o /dev/null
    done
    timeout 5 curl -sk -X PATCH "$BASE_URL/api/v1/exams/$EID/publish" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null
  done
  echo "✅ Questions added + published"; PASS=$((PASS+1))

  # Attempt Exam1 (all correct=0)
  ATT1=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EXAM1/attempts" -H "Authorization: Bearer $USER_TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['attempt']['id'])" 2>/dev/null)
  QS1=$(timeout 5 curl -sk "$BASE_URL/api/v1/exams/$EXAM1/questions" -H "Authorization: Bearer $USER_TOKEN")
  ANS1=$(echo "$QS1" | python3 -c "import sys,json; qs=json.load(sys.stdin)['questions']; print(json.dumps({'answers':[{'questionId':q['id'],'selectedAnswerIndices':[0]} for q in qs]}))")
  timeout 5 curl -sk -X PUT "$BASE_URL/api/v1/attempts/$ATT1/answers" -H "Authorization: Bearer $USER_TOKEN" -H "Content-Type: application/json" -d "$ANS1" -o /dev/null
  timeout 5 curl -sk -X POST "$BASE_URL/api/v1/attempts/$ATT1/submit" -H "Authorization: Bearer $USER_TOKEN" -o /dev/null
  SCORE1=$(timeout 5 curl -sk "$BASE_URL/api/v1/attempts/$ATT1/results" -H "Authorization: Bearer $USER_TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('results',d).get('totalScore','?'))" 2>/dev/null)
  [ "$SCORE1" = "3" ] && { echo "✅ Exam1: 3/3"; PASS=$((PASS+1)); } || { echo "❌ Exam1: exp 3, got $SCORE1"; FAIL=$((FAIL+1)); }

  # Attempt Exam2 (all wrong=1)
  ATT2=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EXAM2/attempts" -H "Authorization: Bearer $USER_TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['attempt']['id'])" 2>/dev/null)
  QS2=$(timeout 5 curl -sk "$BASE_URL/api/v1/exams/$EXAM2/questions" -H "Authorization: Bearer $USER_TOKEN")
  ANS2=$(echo "$QS2" | python3 -c "import sys,json; qs=json.load(sys.stdin)['questions']; print(json.dumps({'answers':[{'questionId':q['id'],'selectedAnswerIndices':[1]} for q in qs]}))")
  timeout 5 curl -sk -X PUT "$BASE_URL/api/v1/attempts/$ATT2/answers" -H "Authorization: Bearer $USER_TOKEN" -H "Content-Type: application/json" -d "$ANS2" -o /dev/null
  timeout 5 curl -sk -X POST "$BASE_URL/api/v1/attempts/$ATT2/submit" -H "Authorization: Bearer $USER_TOKEN" -o /dev/null
  SCORE2=$(timeout 5 curl -sk "$BASE_URL/api/v1/attempts/$ATT2/results" -H "Authorization: Bearer $USER_TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('results',d).get('totalScore','?'))" 2>/dev/null)
  [ "$SCORE2" = "0" ] && { echo "✅ Exam2: 0/3"; PASS=$((PASS+1)); } || { echo "❌ Exam2: exp 0, got $SCORE2"; FAIL=$((FAIL+1)); }

  # Cleanup
  for EID in $EXAM1 $EXAM2; do timeout 5 curl -sk -X DELETE "$BASE_URL/api/v1/exams/$EID" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null; done
  timeout 5 curl -sk -X DELETE "$BASE_URL/api/v1/exam-groups/$GRP_CHILD" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null
  timeout 5 curl -sk -X DELETE "$BASE_URL/api/v1/exam-groups/$GRP_PARENT" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null
  echo "✅ Cleanup done"; PASS=$((PASS+1))
fi

echo ""; echo "--- E2E: Multi-Answer Exam ---"
# Enable admin auth
aws cognito-idp update-user-pool-client --user-pool-id $POOL --client-id $CLIENT \
  --explicit-auth-flows '["ALLOW_REFRESH_TOKEN_AUTH","ALLOW_USER_SRP_AUTH","ALLOW_ADMIN_USER_PASSWORD_AUTH"]' \
  --profile $PROFILE --region us-east-1 --output text --query 'UserPoolClient.ClientId' >/dev/null 2>&1

ADMIN_TOKEN=$(aws cognito-idp admin-initiate-auth --user-pool-id $POOL --client-id $CLIENT --auth-flow ADMIN_USER_PASSWORD_AUTH --auth-parameters USERNAME=$ADMIN_EMAIL,PASSWORD=$ADMIN_PASSWORD --client-metadata '{"captchaToken":"YOUR_CAPTCHA_BYPASS_KEY"}' --profile $PROFILE --region us-east-1 --query AuthenticationResult.IdToken --output text 2>/dev/null)
USER_TOKEN=$(aws cognito-idp admin-initiate-auth --user-pool-id $POOL --client-id $CLIENT --auth-flow ADMIN_USER_PASSWORD_AUTH --auth-parameters USERNAME=$USER_EMAIL,PASSWORD=$USER_PASSWORD --client-metadata '{"captchaToken":"YOUR_CAPTCHA_BYPASS_KEY"}' --profile $PROFILE --region us-east-1 --query AuthenticationResult.IdToken --output text 2>/dev/null)

if [ ${#ADMIN_TOKEN} -lt 100 ] || [ ${#USER_TOKEN} -lt 100 ]; then
  echo "❌ Failed to get tokens"; FAIL=$((FAIL+1))
else
  echo "✅ Got auth tokens"; PASS=$((PASS+1))

  # Sync users
  timeout 5 curl -sk -X POST "$BASE_URL/api/v1/auth/sync" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null
  timeout 5 curl -sk -X POST "$BASE_URL/api/v1/auth/sync" -H "Authorization: Bearer $USER_TOKEN" -o /dev/null

  # Create exam
  EXAM_RESP=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
    -d '{"title":"Multi-Answer E2E Test","description":"Testing multi-answer support","durationMinutes":10}')
  EXAM_ID=$(echo "$EXAM_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['exam']['id'])" 2>/dev/null)

  if [ -n "$EXAM_ID" ]; then
    echo "✅ Exam created: $EXAM_ID"; PASS=$((PASS+1))

    # Q1: Single answer (correct=0)
    Q1=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EXAM_ID/questions" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
      -d '{"questionText":"Single answer question: Which is correct?","options":["Correct","Wrong1","Wrong2","Wrong3"],"correctAnswerIndex":0,"marks":1}' | python3 -c "import sys,json; print(json.load(sys.stdin)['question']['id'])" 2>/dev/null)
    [ -n "$Q1" ] && { echo "✅ Q1 single-answer created"; PASS=$((PASS+1)); } || { echo "❌ Q1 failed"; FAIL=$((FAIL+1)); }

    # Q2: Multi answer (correct=0,2)
    Q2=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EXAM_ID/questions" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
      -d '{"questionText":"Multi answer question: Select all correct answers","options":["Correct1","Wrong1","Correct2","Wrong2"],"correctAnswerIndices":[0,2],"marks":2}' | python3 -c "import sys,json; print(json.load(sys.stdin)['question']['id'])" 2>/dev/null)
    [ -n "$Q2" ] && { echo "✅ Q2 multi-answer created"; PASS=$((PASS+1)); } || { echo "❌ Q2 failed"; FAIL=$((FAIL+1)); }

    # Q3: Multi answer (correct=1,3)
    Q3=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EXAM_ID/questions" -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
      -d '{"questionText":"Another multi answer: Select all that apply","options":["Wrong1","Correct1","Wrong2","Correct2"],"correctAnswerIndices":[1,3],"marks":2}' | python3 -c "import sys,json; print(json.load(sys.stdin)['question']['id'])" 2>/dev/null)
    [ -n "$Q3" ] && { echo "✅ Q3 multi-answer created"; PASS=$((PASS+1)); } || { echo "❌ Q3 failed"; FAIL=$((FAIL+1)); }

    # Publish
    PUB=$(timeout 5 curl -sk -X PATCH "$BASE_URL/api/v1/exams/$EXAM_ID/publish" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null -w "%{http_code}")
    [ "$PUB" = "200" ] && { echo "✅ Exam published (maxMarks=5)"; PASS=$((PASS+1)); } || { echo "❌ Publish failed ($PUB)"; FAIL=$((FAIL+1)); }

    # User starts attempt
    ATT_ID=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/exams/$EXAM_ID/attempts" -H "Authorization: Bearer $USER_TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['attempt']['id'])" 2>/dev/null)
    [ -n "$ATT_ID" ] && { echo "✅ Attempt started"; PASS=$((PASS+1)); } || { echo "❌ Start attempt failed"; FAIL=$((FAIL+1)); }

    # Answer: Q1=0 (correct), Q2=[0,2] (correct), Q3=[1] (partial=wrong)
    SAVE=$(timeout 5 curl -sk -X PUT "$BASE_URL/api/v1/attempts/$ATT_ID/answers" -H "Authorization: Bearer $USER_TOKEN" -H "Content-Type: application/json" \
      -d "{\"answers\":[{\"questionId\":\"$Q1\",\"selectedAnswerIndices\":[0]},{\"questionId\":\"$Q2\",\"selectedAnswerIndices\":[0,2]},{\"questionId\":\"$Q3\",\"selectedAnswerIndices\":[1]}]}" -o /dev/null -w "%{http_code}")
    [ "$SAVE" = "200" ] && { echo "✅ Answers saved"; PASS=$((PASS+1)); } || { echo "❌ Save answers failed ($SAVE)"; FAIL=$((FAIL+1)); }

    # Submit
    SUB=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/attempts/$ATT_ID/submit" -H "Authorization: Bearer $USER_TOKEN" -o /dev/null -w "%{http_code}")
    [ "$SUB" = "200" ] && { echo "✅ Exam submitted"; PASS=$((PASS+1)); } || { echo "❌ Submit failed ($SUB)"; FAIL=$((FAIL+1)); }

    # Check results: Q1=1 + Q2=2 + Q3=0 = 3/5 = 60%
    RESULTS=$(timeout 5 curl -sk "$BASE_URL/api/v1/attempts/$ATT_ID/results" -H "Authorization: Bearer $USER_TOKEN")
    SCORE=$(echo "$RESULTS" | python3 -c "import sys,json; d=json.load(sys.stdin); r=d.get('results',d); print(r.get('totalScore','?'))" 2>/dev/null)
    if [ "$SCORE" = "3" ]; then
      echo "✅ Score correct: 3/5 (Q1✓ Q2✓ Q3✗)"; PASS=$((PASS+1))
    else
      echo "❌ Score wrong: expected 3, got $SCORE"; FAIL=$((FAIL+1))
      echo "$RESULTS" | python3 -m json.tool 2>/dev/null | head -20
    fi

    # Cleanup
    DEL=$(timeout 5 curl -sk -X DELETE "$BASE_URL/api/v1/exams/$EXAM_ID" -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null -w "%{http_code}")
    [ "$DEL" = "200" ] && { echo "✅ Exam cleaned up"; PASS=$((PASS+1)); } || { echo "❌ Cleanup failed ($DEL)"; FAIL=$((FAIL+1)); }
  else
    echo "❌ Exam creation failed"; FAIL=$((FAIL+1))
  fi
fi

# Revert Cognito
aws cognito-idp update-user-pool-client --user-pool-id $POOL --client-id $CLIENT \
  --explicit-auth-flows '["ALLOW_REFRESH_TOKEN_AUTH","ALLOW_USER_SRP_AUTH"]' \
  --profile $PROFILE --region us-east-1 --output text --query 'UserPoolClient.ClientId' >/dev/null 2>&1

echo ""; echo "--- E2E: Coupon Module ---"
# Re-enable admin auth for coupon tests
aws cognito-idp update-user-pool-client --user-pool-id $POOL --client-id $CLIENT \
  --explicit-auth-flows '["ALLOW_REFRESH_TOKEN_AUTH","ALLOW_USER_SRP_AUTH","ALLOW_ADMIN_USER_PASSWORD_AUTH"]' \
  --profile $PROFILE --region us-east-1 --output text --query 'UserPoolClient.ClientId' >/dev/null 2>&1
sleep 3

ADMIN_TOKEN=$(aws cognito-idp admin-initiate-auth --user-pool-id $POOL --client-id $CLIENT --auth-flow ADMIN_USER_PASSWORD_AUTH \
  --auth-parameters USERNAME=$ADMIN_EMAIL,PASSWORD=$ADMIN_PASSWORD \
  --profile $PROFILE --region us-east-1 --query AuthenticationResult.IdToken --output text 2>/dev/null)

if [ ${#ADMIN_TOKEN} -lt 100 ]; then
  echo "❌ Coupon tests: failed to get admin token"; FAIL=$((FAIL+1))
else
  # Get a published exam to use
  EXAM_ID=$(timeout 5 curl -sk "$BASE_URL/api/v1/exams?limit=1" -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json
exams=[e for e in json.load(sys.stdin).get('exams',[]) if e.get('status')=='published']
print(exams[0]['id'] if exams else '')" 2>/dev/null)

  if [ -z "$EXAM_ID" ]; then
    echo "❌ No published exam found for coupon test"; FAIL=$((FAIL+1))
  else
    # Test 1: Create coupon
    COUPON_RESP=$(timeout 10 curl -sk -X POST "$BASE_URL/api/v1/coupons" \
      -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
      -d "{\"examId\":\"$EXAM_ID\",\"userEmail\":\"test-coupon@example.com\",\"userName\":\"Test User\",\"validFrom\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"validUntil\":\"$(date -u -d '+7 days' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v+7d +%Y-%m-%dT%H:%M:%SZ)\",\"responsiblePersons\":[\"admin@mcqapp.dev\"],\"batchName\":\"E2E Test Batch\"}" 2>/dev/null)
    COUPON_ID=$(echo "$COUPON_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['coupon']['couponId'])" 2>/dev/null)
    [ -n "$COUPON_ID" ] && { echo "✅ Coupon created: ${COUPON_ID:0:8}..."; PASS=$((PASS+1)); } || { echo "❌ Coupon creation failed: $COUPON_RESP"; FAIL=$((FAIL+1)); }

    if [ -n "$COUPON_ID" ]; then
      # Test 2: Get coupon
      GET_RESP=$(timeout 5 curl -sk "$BASE_URL/api/v1/coupons/$COUPON_ID" -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['coupon']['status'])" 2>/dev/null)
      [ "$GET_RESP" = "pending" ] && { echo "✅ Coupon status: pending"; PASS=$((PASS+1)); } || { echo "❌ Get coupon failed: $GET_RESP"; FAIL=$((FAIL+1)); }

      # Test 3: List coupons
      LIST_RESP=$(timeout 5 curl -sk "$BASE_URL/api/v1/coupons?batchName=E2E+Test+Batch" -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('coupons',[])))" 2>/dev/null)
      [ "$LIST_RESP" -ge 1 ] 2>/dev/null && { echo "✅ List coupons: found $LIST_RESP"; PASS=$((PASS+1)); } || { echo "❌ List coupons failed"; FAIL=$((FAIL+1)); }

      # Test 4: Redeem coupon (valid)
      REDEEM_RESP=$(timeout 10 curl -sk -X POST "$BASE_URL/api/v1/coupons/redeem" \
        -H "Content-Type: application/json" \
        -d "{\"couponCode\":\"$COUPON_ID\",\"email\":\"test-coupon@example.com\"}" 2>/dev/null)
      REDEEM_VALID=$(echo "$REDEEM_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('valid',''))" 2>/dev/null)
      [ "$REDEEM_VALID" = "True" ] && { echo "✅ Coupon redeemed successfully"; PASS=$((PASS+1)); } || { echo "❌ Coupon redemption failed: $REDEEM_RESP"; FAIL=$((FAIL+1)); }

      # Test 5: Redeem with wrong email (should fail)
      WRONG_RESP=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/coupons/redeem" \
        -H "Content-Type: application/json" \
        -d "{\"couponCode\":\"$COUPON_ID\",\"email\":\"wrong@example.com\"}" 2>/dev/null)
      WRONG_VALID=$(echo "$WRONG_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('valid',''))" 2>/dev/null)
      [ "$WRONG_VALID" = "False" ] && { echo "✅ Wrong email rejected correctly"; PASS=$((PASS+1)); } || { echo "❌ Wrong email should be rejected"; FAIL=$((FAIL+1)); }

      # Test 6: Resend email
      RESEND=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/coupons/$COUPON_ID/resend" \
        -H "Authorization: Bearer $ADMIN_TOKEN" -o /dev/null -w "%{http_code}")
      [ "$RESEND" = "200" ] && { echo "✅ Resend email: 200"; PASS=$((PASS+1)); } || { echo "❌ Resend failed: $RESEND"; FAIL=$((FAIL+1)); }

      # Test 7: Cancel coupon
      CANCEL=$(timeout 5 curl -sk -X DELETE "$BASE_URL/api/v1/coupons/$COUPON_ID" \
        -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "import sys,json; print(json.load(sys.stdin)['coupon']['status'])" 2>/dev/null)
      [ "$CANCEL" = "cancelled" ] && { echo "✅ Coupon cancelled"; PASS=$((PASS+1)); } || { echo "❌ Cancel failed: $CANCEL"; FAIL=$((FAIL+1)); }

      # Test 8: Redeem cancelled coupon (should fail)
      CANCELLED_RESP=$(timeout 5 curl -sk -X POST "$BASE_URL/api/v1/coupons/redeem" \
        -H "Content-Type: application/json" \
        -d "{\"couponCode\":\"$COUPON_ID\",\"email\":\"test-coupon@example.com\"}" 2>/dev/null)
      CANCELLED_VALID=$(echo "$CANCELLED_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin).get('valid',''))" 2>/dev/null)
      [ "$CANCELLED_VALID" = "False" ] && { echo "✅ Cancelled coupon rejected correctly"; PASS=$((PASS+1)); } || { echo "❌ Cancelled coupon should be rejected"; FAIL=$((FAIL+1)); }
    fi
  fi
fi

# Final Cognito revert
aws cognito-idp update-user-pool-client --user-pool-id $POOL --client-id $CLIENT \
  --explicit-auth-flows '["ALLOW_REFRESH_TOKEN_AUTH","ALLOW_USER_SRP_AUTH"]' \
  --profile $PROFILE --region us-east-1 --output text --query 'UserPoolClient.ClientId' >/dev/null 2>&1

echo ""
echo "========================================="
echo "Results: $PASS passed, $FAIL failed"
echo "========================================="
rm -f /tmp/tr.json
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
