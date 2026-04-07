import Joi from 'joi';

export const saveAnswersSchema = Joi.object({
  answers: Joi.array().items(
    Joi.object({
      questionId: Joi.string().uuid().required(),
      selectedAnswerIndex: Joi.number().integer().min(0).max(3).optional(),
      selectedAnswerIndices: Joi.array().items(Joi.number().integer().min(0).max(3)).min(1).max(4).optional()
    }).or('selectedAnswerIndex', 'selectedAnswerIndices')
  ).min(1).required()
});
