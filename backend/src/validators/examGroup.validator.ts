import Joi from 'joi';

export const createExamGroupSchema = Joi.object({
  name: Joi.string().min(1).max(200).required(),
  description: Joi.string().max(1000).optional().allow(''),
  parentId: Joi.string().uuid().optional().allow(null),
});

export const updateExamGroupSchema = Joi.object({
  name: Joi.string().min(1).max(200).optional(),
  description: Joi.string().max(1000).optional().allow(''),
  parentId: Joi.string().uuid().optional().allow(null),
}).min(1);
