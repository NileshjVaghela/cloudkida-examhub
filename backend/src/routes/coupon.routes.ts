import { Router, Request, Response } from 'express';
import { couponService } from '../services/CouponService';
import { authenticate, requireAdmin } from '../middleware';
import { validate } from '../middleware/validate';
import { createCouponSchema, bulkCouponSchema, redeemCouponSchema, approveResultSchema, extendValiditySchema } from '../validators/coupon.validator';

const router = Router();

// GET /api/v1/coupons — list (admin)
router.get('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, examId, batchName, page, limit } = req.query;
    const result = await couponService.getCoupons({
      status: status as any,
      examId: examId as string,
      batchName: batchName as string,
      page: page ? parseInt(page as string) : 1,
      limit: limit ? parseInt(limit as string) : 20,
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/v1/coupons/:id — get single (admin)
router.get('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const coupon = await couponService.getCoupon(req.params.id);
    if (!coupon) { res.status(404).json({ error: 'Coupon not found' }); return; }
    res.json({ coupon });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/v1/coupons — create single (admin)
router.post('/', authenticate, requireAdmin, validate(createCouponSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const coupon = await couponService.createCoupon({ ...req.body, createdBy: req.user!.email });
    res.status(201).json({ coupon });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    res.status(msg.includes('not found') || msg.includes('not published') ? 400 : 500).json({ error: msg });
  }
});

// POST /api/v1/coupons/bulk — create bulk (admin)
router.post('/bulk', authenticate, requireAdmin, validate(bulkCouponSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await couponService.createBulk({ ...req.body, createdBy: req.user!.email });
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/v1/coupons/redeem — redeem (public)
router.post('/redeem', validate(redeemCouponSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const { couponCode, email } = req.body;
    const result = await couponService.redeemCoupon(couponCode, email);
    res.json({ valid: true, examId: result.coupon.examId, sessionToken: result.sessionToken });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Redemption failed';
    res.status(400).json({ valid: false, error: msg });
  }
});

// DELETE /api/v1/coupons/:id — cancel (admin)
router.delete('/:id', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const coupon = await couponService.cancelCoupon(req.params.id);
    res.json({ coupon });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
  }
});

// POST /api/v1/coupons/:id/approve — approve result (admin)
router.post('/:id/approve', authenticate, requireAdmin, validate(approveResultSchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const coupon = await couponService.approveResult(req.params.id, req.user!.email, req.body.notes);
    res.json({ coupon });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
  }
});

// PATCH /api/v1/coupons/:id/extend — extend validity (admin)
router.patch('/:id/extend', authenticate, requireAdmin, validate(extendValiditySchema), async (req: Request, res: Response): Promise<void> => {
  try {
    const coupon = await couponService.extendValidity(req.params.id, req.body.validUntil);
    res.json({ coupon });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
  }
});

// POST /api/v1/coupons/:id/resend — resend email (admin)
router.post('/:id/resend', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    await couponService.resendEmail(req.params.id);
    res.json({ message: 'Email sent' });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Internal server error';
    res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
  }
});

// POST /api/v1/coupons/batch/:batchName/remind — batch reminder (admin)
router.post('/batch/:batchName/remind', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await couponService.sendBatchReminder(req.params.batchName);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
