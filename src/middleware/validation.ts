import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

export const validateRegister = (req: Request, res: Response, next: NextFunction): void => {
  const schema = Joi.object({
    name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    role: Joi.string().valid('user', 'company').required(),
    visaType: Joi.string().optional(),
    phone: Joi.string().optional()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      success: false,
      message: error.details[0].message
    });
    return;
  }

  next();
};

export const validateLogin = (req: Request, res: Response, next: NextFunction): void => {
  const schema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      success: false,
      message: error.details[0].message
    });
    return;
  }

  next();
};

export const validateApartment = (req: Request, res: Response, next: NextFunction): void => {
  const schema = Joi.object({
    title: Joi.string().min(5).max(255).required(),
    description: Joi.string().min(10).required(),
    rent: Joi.number().positive().required(),
    deposit: Joi.number().min(0).default(0),
    keyMoney: Joi.number().min(0).default(0),
    maintenanceFee: Joi.number().min(0).default(0),
    size: Joi.number().positive().required(),
    layout: Joi.string().required(),
    furnished: Joi.boolean().default(false),
    visaFriendly: Joi.boolean().default(false),
    petFriendly: Joi.boolean().default(false),
    noGuarantor: Joi.boolean().default(false),
    location: Joi.string().required(),
    latitude: Joi.number().min(-90).max(90).optional(),
    longitude: Joi.number().min(-180).max(180).optional()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      success: false,
      message: error.details[0].message
    });
    return;
  }

  next();
};

export const validateInquiry = (req: Request, res: Response, next: NextFunction): void => {
  const schema = Joi.object({
    apartmentId: Joi.number().positive().required(),
    message: Joi.string().min(10).required()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      success: false,
      message: error.details[0].message
    });
    return;
  }

  next();
};

export const validateAppointment = (req: Request, res: Response, next: NextFunction): void => {
  const schema = Joi.object({
    apartmentId: Joi.number().positive().required(),
    date: Joi.date().iso().required(),
    time: Joi.string().pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
    notes: Joi.string().optional()
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      success: false,
      message: error.details[0].message
    });
    return;
  }

  next();
}; 