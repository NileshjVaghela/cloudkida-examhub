import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { EventBridgeClient, PutRuleCommand, PutTargetsCommand } from '@aws-sdk/client-eventbridge';
import { CognitoIdentityProviderClient, AdminCreateUserCommand, AdminGetUserCommand } from '@aws-sdk/client-cognito-identity-provider';
import jwt from 'jsonwebtoken';
import { couponRepository } from '../repositories/CouponRepository';
import { Coupon, CreateCouponDTO, CouponFilters } from '../models/Coupon';
import { examRepository } from '../repositories';

const ses = new SESClient({ region: process.env.AWS_REGION || 'us-east-1' });
const eventbridge = new EventBridgeClient({ region: process.env.AWS_REGION || 'us-east-1' });
const cognito = new CognitoIdentityProviderClient({ region: process.env.AWS_REGION || 'us-east-1' });

const FROM_EMAIL = process.env.SES_FROM_EMAIL || 'noreply@cloudkida.com';
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID || '';
const COUPON_JWT_SECRET = process.env.COUPON_JWT_SECRET || 'coupon-secret-change-in-prod';
const APP_URL = process.env.APP_URL || 'https://dev.mcq.cloudkida.com';

async function sendEmail(to: string[], subject: string, body: string): Promise<void> {
  if (!FROM_EMAIL) return;
  try {
    await ses.send(new SendEmailCommand({
      Source: FROM_EMAIL,
      Destination: { ToAddresses: to },
      Message: {
        Subject: { Data: subject },
        Body: { Html: { Data: body } },
      },
    }));
  } catch (err) {
    console.error('Email send failed:', err);
  }
}

async function ensureCognitoUser(email: string, name: string): Promise<void> {
  if (!USER_POOL_ID) return;
  try {
    await cognito.send(new AdminGetUserCommand({ UserPoolId: USER_POOL_ID, Username: email }));
  } catch {
    // User doesn't exist — create
    await cognito.send(new AdminCreateUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: email,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'email_verified', Value: 'true' },
        { Name: 'name', Value: name },
      ],
      DesiredDeliveryMediums: ['EMAIL'],
    }));
  }
}

async function scheduleReminder(couponId: string, triggerAt: Date, type: '1day' | '1hour'): Promise<void> {
  if (!process.env.COUPON_LAMBDA_ARN) return;
  try {
    const ruleName = `coupon-reminder-${couponId}-${type}`;
    const cron = `cron(${triggerAt.getMinutes()} ${triggerAt.getHours()} ${triggerAt.getDate()} ${triggerAt.getMonth() + 1} ? ${triggerAt.getFullYear()})`;
    await eventbridge.send(new PutRuleCommand({ Name: ruleName, ScheduleExpression: cron, State: 'ENABLED' }));
    await eventbridge.send(new PutTargetsCommand({
      Rule: ruleName,
      Targets: [{ Id: '1', Arn: process.env.COUPON_LAMBDA_ARN, Input: JSON.stringify({ couponId, reminderType: type }) }],
    }));
  } catch (err) {
    console.error('Schedule reminder failed:', err);
  }
}

export class CouponService {
  async createCoupon(data: CreateCouponDTO): Promise<Coupon> {
    // Verify exam exists
    const exam = await examRepository.findById(data.examId);
    if (!exam) throw new Error('Exam not found');
    if (exam.status !== 'published') throw new Error('Exam is not published');

    data.examTitle = exam.title;
    const coupon = await couponRepository.create(data);

    // Auto-create Cognito user
    await ensureCognitoUser(coupon.userEmail, coupon.userName);

    // Send assignment email
    await sendEmail(
      [coupon.userEmail],
      `You have been assigned an exam: ${coupon.examTitle}`,
      `<h2>Hello ${coupon.userName},</h2>
       <p>You have been assigned an exam: <strong>${coupon.examTitle}</strong></p>
       ${coupon.batchName ? `<p>Batch: ${coupon.batchName}</p>` : ''}
       ${coupon.instructions ? `<p><strong>Instructions:</strong> ${coupon.instructions}</p>` : ''}
       <p><strong>Coupon Code:</strong> <code>${coupon.couponId}</code></p>
       <p><strong>Valid From:</strong> ${new Date(coupon.validFrom).toLocaleString()}</p>
       <p><strong>Valid Until:</strong> ${new Date(coupon.validUntil).toLocaleString()}</p>
       <p>To start your exam, visit: <a href="${APP_URL}/coupon">${APP_URL}/coupon</a></p>`
    );

    // Schedule reminders
    const validUntil = new Date(coupon.validUntil);
    const oneDayBefore = new Date(validUntil.getTime() - 24 * 3600 * 1000);
    const oneHourBefore = new Date(validUntil.getTime() - 3600 * 1000);
    if (oneDayBefore > new Date()) await scheduleReminder(coupon.couponId, oneDayBefore, '1day');
    if (oneHourBefore > new Date()) await scheduleReminder(coupon.couponId, oneHourBefore, '1hour');

    return coupon;
  }

  async createBulk(data: Omit<CreateCouponDTO, 'userEmail' | 'userName'> & { users: { email: string; name: string }[] }): Promise<{ created: number; failed: number; coupons: Coupon[] }> {
    const results: Coupon[] = [];
    let failed = 0;
    for (const user of data.users) {
      try {
        const coupon = await this.createCoupon({ ...data, userEmail: user.email, userName: user.name });
        results.push(coupon);
      } catch {
        failed++;
      }
    }
    return { created: results.length, failed, coupons: results };
  }

  async redeemCoupon(couponId: string, email: string): Promise<{ coupon: Coupon; sessionToken: string }> {
    const coupon = await couponRepository.findById(couponId);
    if (!coupon) throw new Error('Invalid coupon code');
    if (coupon.userEmail !== email.toLowerCase()) throw new Error('Email does not match coupon');

    const now = new Date();
    if (new Date(coupon.validUntil) < now) throw new Error('Coupon has expired');
    if (new Date(coupon.validFrom) > now) throw new Error('Coupon is not yet valid');
    if (coupon.status === 'used') throw new Error('Coupon has already been used');
    if (coupon.status === 'cancelled') throw new Error('Coupon has been cancelled');
    if (coupon.attemptsUsed >= coupon.maxAttempts) throw new Error('No attempts remaining');

    // Generate session token (30 min expiry)
    const sessionToken = jwt.sign({ couponId, examId: coupon.examId, email }, COUPON_JWT_SECRET, { expiresIn: '30m' });
    const sessionExpiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    await couponRepository.update(couponId, { status: 'active', sessionToken, sessionExpiresAt });

    return { coupon: { ...coupon, status: 'active', sessionToken, sessionExpiresAt }, sessionToken };
  }

  async recordSubmission(couponId: string, attemptId: string): Promise<void> {
    const coupon = await couponRepository.findById(couponId);
    if (!coupon) return;

    await couponRepository.update(couponId, {
      status: 'used',
      attemptsUsed: coupon.attemptsUsed + 1,
      attemptId,
      sessionToken: undefined,
      sessionExpiresAt: undefined,
    });

    // Notify admin + responsible persons
    const recipients = [...coupon.responsiblePersons];
    await sendEmail(
      recipients,
      `Exam submitted by ${coupon.userName} — Awaiting approval`,
      `<h2>Exam Submission</h2>
       <p><strong>User:</strong> ${coupon.userName} (${coupon.userEmail})</p>
       <p><strong>Exam:</strong> ${coupon.examTitle}</p>
       ${coupon.batchName ? `<p><strong>Batch:</strong> ${coupon.batchName}</p>` : ''}
       <p><strong>Submitted At:</strong> ${new Date().toLocaleString()}</p>
       <p>Please review and approve the result at: <a href="${APP_URL}/admin/coupons/${couponId}">${APP_URL}/admin/coupons/${couponId}</a></p>`
    );
  }

  async approveResult(couponId: string, _adminEmail: string, notes?: string): Promise<Coupon> {
    const coupon = await couponRepository.findById(couponId);
    if (!coupon) throw new Error('Coupon not found');
    if (coupon.status !== 'used') throw new Error('Exam not yet submitted');
    if (coupon.resultApproved) throw new Error('Result already approved');

    await couponRepository.update(couponId, { resultApproved: true, approvalNotes: notes });

    // Get attempt result from MCQ app
    let scoreInfo = '';
    if (coupon.attemptId) {
      try {
        const { executeQuery } = await import('../database/connection');
        const rows = await executeQuery<any[]>('SELECT total_score, percentage FROM exam_attempts WHERE id = ?', [coupon.attemptId]);
        if (rows.length) {
          const { total_score, percentage } = rows[0];
          const passed = percentage >= 50;
          scoreInfo = `<p><strong>Score:</strong> ${total_score} / ${coupon.examTitle}</p>
                       <p><strong>Percentage:</strong> ${Number(percentage).toFixed(1)}%</p>
                       <p><strong>Result:</strong> <span style="color:${passed ? 'green' : 'red'}">${passed ? 'PASS' : 'FAIL'}</span></p>`;
          if (notes) scoreInfo += `<p><strong>Feedback:</strong> ${notes}</p>`;
        }
      } catch {}
    }

    await sendEmail(
      [coupon.userEmail],
      `Your exam result: ${coupon.examTitle}`,
      `<h2>Hello ${coupon.userName},</h2>
       <p>Your exam result for <strong>${coupon.examTitle}</strong> has been approved.</p>
       ${scoreInfo}
       <p>Thank you for taking the exam.</p>`
    );

    await couponRepository.update(couponId, { resultEmailSent: true });
    return (await couponRepository.findById(couponId))!;
  }

  async extendValidity(couponId: string, newValidUntil: string): Promise<Coupon> {
    const coupon = await couponRepository.findById(couponId);
    if (!coupon) throw new Error('Coupon not found');
    if (['used', 'cancelled'].includes(coupon.status)) throw new Error('Cannot extend a used or cancelled coupon');

    const newTtl = Math.floor(new Date(newValidUntil).getTime() / 1000) + 90 * 24 * 3600;
    await couponRepository.update(couponId, { validUntil: newValidUntil, ttl: newTtl });

    await sendEmail(
      [coupon.userEmail],
      `Your exam coupon validity has been extended: ${coupon.examTitle}`,
      `<h2>Hello ${coupon.userName},</h2>
       <p>Your exam coupon for <strong>${coupon.examTitle}</strong> has been extended.</p>
       <p><strong>New Valid Until:</strong> ${new Date(newValidUntil).toLocaleString()}</p>`
    );

    return (await couponRepository.findById(couponId))!;
  }

  async resendEmail(couponId: string): Promise<void> {
    const coupon = await couponRepository.findById(couponId);
    if (!coupon) throw new Error('Coupon not found');
    if (!['pending', 'active'].includes(coupon.status)) throw new Error('Can only resend for pending or active coupons');

    await sendEmail(
      [coupon.userEmail],
      `Reminder: You have been assigned an exam: ${coupon.examTitle}`,
      `<h2>Hello ${coupon.userName},</h2>
       <p>This is a reminder that you have been assigned an exam: <strong>${coupon.examTitle}</strong></p>
       <p><strong>Coupon Code:</strong> <code>${coupon.couponId}</code></p>
       <p><strong>Valid Until:</strong> ${new Date(coupon.validUntil).toLocaleString()}</p>
       <p>To start your exam, visit: <a href="${APP_URL}/coupon">${APP_URL}/coupon</a></p>`
    );
  }

  async sendBatchReminder(batchName: string): Promise<{ sent: number }> {
    const coupons = await couponRepository.findByBatch(batchName);
    const eligible = coupons.filter(c => ['pending', 'active'].includes(c.status));
    for (const coupon of eligible) {
      await this.resendEmail(coupon.couponId);
    }
    return { sent: eligible.length };
  }

  async getCoupons(filters: CouponFilters) {
    return couponRepository.list(filters);
  }

  async getCoupon(couponId: string) {
    return couponRepository.findById(couponId);
  }

  async cancelCoupon(couponId: string): Promise<Coupon> {
    const coupon = await couponRepository.findById(couponId);
    if (!coupon) throw new Error('Coupon not found');
    if (coupon.status === 'used') throw new Error('Cannot cancel a used coupon');
    await couponRepository.update(couponId, { status: 'cancelled' });
    return (await couponRepository.findById(couponId))!;
  }

  verifyCouponSession(token: string): { couponId: string; examId: string; email: string } {
    try {
      return jwt.verify(token, COUPON_JWT_SECRET) as any;
    } catch {
      throw new Error('Invalid or expired coupon session');
    }
  }
}

export const couponService = new CouponService();
