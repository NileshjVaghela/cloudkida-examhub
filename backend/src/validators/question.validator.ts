import Joi from 'joi';

export const createQuestionSchema = Joi.object({
  questionText: Joi.string().min(10).max(2000).required(),
  options: Joi.array().items(Joi.string().min(1).max(500)).length(4).required(),
  correctAnswerIndex: Joi.number().integer().min(0).max(3).optional(),
  correctAnswerIndices: Joi.array().items(Joi.number().integer().min(0).max(3)).min(1).max(4).optional(),
  marks: Joi.number().integer().min(1).max(100).required()
}).or('correctAnswerIndex', 'correctAnswerIndices');

export const updateQuestionSchema = Joi.object({
  questionText: Joi.string().min(10).max(2000).optional(),
  options: Joi.array().items(Joi.string().min(1).max(500)).length(4).optional(),
  correctAnswerIndex: Joi.number().integer().min(0).max(3).optional(),
  correctAnswerIndices: Joi.array().items(Joi.number().integer().min(0).max(3)).min(1).max(4).optional(),
  marks: Joi.number().integer().min(1).max(100).optional()
}).min(1);

export const generateQuestionsSchema = Joi.object({
  examId: Joi.string().uuid().required(),
  topic: Joi.string().min(3).max(200).required(),
  count: Joi.number().integer().min(1).max(20).required(),
  difficulty: Joi.string().valid('easy', 'medium', 'hard').required()
});
