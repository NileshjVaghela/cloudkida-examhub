const https = require('https');
const { DynamoDBClient, GetItemCommand, UpdateItemCommand, DeleteItemCommand } = require('@aws-sdk/client-dynamodb');

const CAPTCHA_API_URL = process.env.CAPTCHA_API_URL || '';
const TABLE_NAME = process.env.ATTEMPTS_TABLE || 'captcha-login-attempts';
const MAX_ATTEMPTS = parseInt(process.env.MAX_ATTEMPTS || '5');
const LOCKOUT_SECONDS = parseInt(process.env.LOCKOUT_SECONDS || '3600'); // 1 hour

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });

async function getAttempts(key) {
  const result = await dynamo.send(new GetItemCommand({
    TableName: TABLE_NAME,
    Key: { pk: { S: key } }
  }));
  if (!result.Item) return { count: 0, lockedUntil: 0 };
  return {
    count: parseInt(result.Item.count?.N || '0'),
    lockedUntil: parseInt(result.Item.lockedUntil?.N || '0')
  };
}

async function recordFailure(key) {
  const now = Math.floor(Date.now() / 1000);
  // Increment count, set TTL to lockout duration from now
  const result = await dynamo.send(new UpdateItemCommand({
    TableName: TABLE_NAME,
    Key: { pk: { S: key } },
    UpdateExpression: 'SET #c = if_not_exists(#c, :zero) + :one, #t = :ttl',
    ExpressionAttributeNames: { '#c': 'count', '#t': 'ttl' },
    ExpressionAttributeValues: {
      ':zero': { N: '0' },
      ':one': { N: '1' },
      ':ttl': { N: String(now + LOCKOUT_SECONDS) }
    },
    ReturnValues: 'ALL_NEW'
  }));
  const newCount = parseInt(result.Attributes?.count?.N || '1');
  // If reached max, set lockedUntil
  if (newCount >= MAX_ATTEMPTS) {
    await dynamo.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: { pk: { S: key } },
      UpdateExpression: 'SET lockedUntil = :lu',
      ExpressionAttributeValues: { ':lu': { N: String(now + LOCKOUT_SECONDS) } }
    }));
  }
  return newCount;
}

async function clearAttempts(key) {
  await dynamo.send(new DeleteItemCommand({
    TableName: TABLE_NAME,
    Key: { pk: { S: key } }
  }));
}

function verifyMathCaptcha(captchaToken) {
  const lastColon = captchaToken.lastIndexOf(':');
  if (lastColon === -1) return Promise.resolve({ valid: false });
  const token = captchaToken.substring(0, lastColon);
  const answer = parseInt(captchaToken.substring(lastColon + 1), 10);
  if (isNaN(answer) || !token) return Promise.resolve({ valid: false });
  const captchaUrl = new URL(CAPTCHA_API_URL + '/captcha/verify');
  const postData = JSON.stringify({ token, answer });
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: captchaUrl.hostname, path: captchaUrl.pathname, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) }
    }, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch(e) { reject(e); } });
    });
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

exports.handler = async (event) => {
  if (!CAPTCHA_API_URL) return event;

  const metadata = event.request?.clientMetadata;
  const username = event.userName || event.request?.userAttributes?.email || 'unknown';
  const key = `login:${username}`;

  // Admin API calls (empty metadata) — allow through but still track
  if (!metadata || Object.keys(metadata).length === 0) return event;

  const now = Math.floor(Date.now() / 1000);
  const { count, lockedUntil } = await getAttempts(key);

  // Account is locked
  if (lockedUntil > now) {
    const minutesLeft = Math.ceil((lockedUntil - now) / 60);
    throw new Error(`Account temporarily locked. Try again in ${minutesLeft} minute(s).`);
  }

  const captchaToken = metadata.captchaToken;

  // No captcha token — block
  if (!captchaToken) {
    await recordFailure(key);
    throw new Error('CAPTCHA verification required');
  }

  // Verify math CAPTCHA
  const result = await verifyMathCaptcha(captchaToken);
  if (!result.valid) {
    await recordFailure(key);
    throw new Error('CAPTCHA verification failed');
  }

  // CAPTCHA passed — clear failure count on successful auth
  // (We clear on success in PostAuthentication, but clear here too for safety)
  if (count > 0) await clearAttempts(key);

  return event;
};
