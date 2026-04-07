import { Router } from 'express';
import authRoutes from './auth.routes';
import examRoutes from './exam.routes';
import examGroupRoutes from './examGroup.routes';
import questionRoutes from './question.routes';
import attemptRoutes from './attempt.routes';
import analyticsRoutes from './analytics.routes';

import captchaRoutes from './captcha.routes';
import couponRoutes from './coupon.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/exams', examRoutes);
router.use('/captcha', captchaRoutes);
router.use('/coupons', couponRoutes);
router.use('/exam-groups', examGroupRoutes);
router.use('/', questionRoutes); // Mount question routes at root level
router.use('/', attemptRoutes); // Mount attempt routes at root level
router.use('/', analyticsRoutes); // Mount analytics routes at root level

export default router;
