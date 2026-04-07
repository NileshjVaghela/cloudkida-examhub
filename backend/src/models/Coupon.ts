export type CouponStatus = 'pending' | 'active' | 'used' | 'expired' | 'cancelled';

export interface Coupon {
  couponId: string;
  examId: string;
  examTitle: string;
  userEmail: string;
  userName: string;
  validFrom: string;
  validUntil: string;
  maxAttempts: number;
  attemptsUsed: number;
  status: CouponStatus;
  responsiblePersons: string[];
  createdBy: string;
  createdAt: string;
  resultApproved: boolean;
  resultEmailSent: boolean;
  attemptId?: string;
  batchName?: string;
  instructions?: string;
  sessionToken?: string;
  sessionExpiresAt?: string;
  approvalNotes?: string;
  ttl?: number;
}

export interface CreateCouponDTO {
  examId: string;
  examTitle: string;
  userEmail: string;
  userName: string;
  validFrom: string;
  validUntil: string;
  responsiblePersons: string[];
  createdBy: string;
  batchName?: string;
  instructions?: string;
}

export interface CouponFilters {
  status?: CouponStatus;
  examId?: string;
  batchName?: string;
  page?: number;
  limit?: number;
}
