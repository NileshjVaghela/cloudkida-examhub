import Joi from 'joi';

export const createCouponSchema = Joi.object({
  examId: Joi.string().uuid().required(),
  userEmail: Joi.string().email().required(),
  userName: Joi.string().min(1).max(200).required(),
  validFrom: Joi.string().isoDate().required(),
  validUntil: Joi.string().isoDate().required(),
  responsiblePersons: Joi.array().items(Joi.string().email()).min(1).required(),
  batchName: Joi.string().max(200).optional().allow(''),
  instructions: Joi.string().max(500).optional().allow(''),
});

export const bulkCouponSchema = Joi.object({
  examId: Joi.string().uuid().required(),
  validFrom: Joi.string().isoDate().required(),
  validUntil: Joi.string().isoDate().required(),
  responsiblePersons: Joi.array().items(Joi.string().email()).min(1).required(),
  batchName: Joi.string().max(200).optional().allow(''),
  instructions: Joi.string().max(500).optional().allow(''),
  users: Joi.array().items(Joi.object({
    email: Joi.string().email().required(),
    name: Joi.string().min(1).max(200).required(),
  })).min(1).required(),
});

export const redeemCouponSchema = Joi.object({
  couponCode: Joi.string().uuid().required(),
  email: Joi.string().email().required(),
});

export const approveResultSchema = Joi.object({
  notes: Joi.string().max(500).optional().allow(''),
});

export const extendValiditySchema = Joi.object({
  validUntil: Joi.string().isoDate().required(),
});
