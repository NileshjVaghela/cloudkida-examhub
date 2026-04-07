import Joi from 'joi';

export const createExamSchema = Joi.object({
  title: Joi.string().min(1).max(200).required().messages({
    'string.min': 'Title must not be empty',
    'string.max': 'Title must not exceed 200 characters',
    'any.required': 'Title is required'
  }),
  description: Joi.string().min(1).required().messages({
    'string.min': 'Description must not be empty',
    'any.required': 'Description is required'
  }),
  durationMinutes: Joi.number().integer().min(1).required().messages({
    'number.min': 'Duration must be at least 1 minute',
    'any.required': 'Duration is required'
  }),
  groupId: Joi.string().uuid().optional().allow(null)
});

export const updateExamSchema = Joi.object({
  title: Joi.string().min(1).max(200).messages({
    'string.min': 'Title must not be empty',
    'string.max': 'Title must not exceed 200 characters'
  }),
  description: Joi.string().min(1).messages({
    'string.min': 'Description must not be empty'
  }),
  durationMinutes: Joi.number().integer().min(1).messages({
    'number.min': 'Duration must be at least 1 minute'
  }),
  groupId: Joi.string().uuid().optional().allow(null)
}).min(1);
