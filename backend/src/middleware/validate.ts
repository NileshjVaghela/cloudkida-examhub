import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';

export function validate(schema: Joi.ObjectSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const { error } = schema.validate(req.body, { abortEarly: false });
    
    if (error) {
      next(error);
      return;
    }
    
    next();
  };
}
