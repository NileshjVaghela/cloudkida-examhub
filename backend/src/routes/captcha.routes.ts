import { Router, Request, Response } from 'express';
import https from 'https';
import { SignatureV4 } from '@aws-sdk/signature-v4';
import { Sha256 } from '@aws-crypto/sha256-js';
import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { HttpRequest } from '@aws-sdk/protocol-http';
import { URL } from 'url';

const CAPTCHA_API_URL = process.env.CAPTCHA_API_URL || '';
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';

async function callCaptchaService(method: string, path: string, body?: object): Promise<{ status: number; data: any }> {
  const url = new URL(CAPTCHA_API_URL + path);
  const bodyStr = body ? JSON.stringify(body) : undefined;

  const request = new HttpRequest({
    method,
    hostname: url.hostname,
    path: url.pathname,
    headers: {
      host: url.hostname,
      'content-type': 'application/json',
    },
    body: bodyStr,
  });

  const signer = new SignatureV4({
    credentials: defaultProvider(),
    region: AWS_REGION,
    service: 'execute-api',
    sha256: Sha256,
  });

  const signed = await signer.sign(request);

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: url.hostname,
      path: url.pathname,
      method,
      headers: signed.headers,
    }, (res) => {
      let data = '';
      res.on('data', (d) => data += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode || 500, data: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode || 500, data }); }
      });
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

const router = Router();

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  if (!CAPTCHA_API_URL) { res.status(503).json({ error: 'CAPTCHA service not configured' }); return; }
  try {
    const result = await callCaptchaService('GET', '/captcha');
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'CAPTCHA service unavailable' });
  }
});

router.post('/verify', async (req: Request, res: Response): Promise<void> => {
  if (!CAPTCHA_API_URL) { res.status(503).json({ error: 'CAPTCHA service not configured' }); return; }
  try {
    const result = await callCaptchaService('POST', '/captcha/verify', req.body);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'CAPTCHA service unavailable' });
  }
});

export default router;
