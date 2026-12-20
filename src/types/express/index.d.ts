import { Request } from 'express';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: 'user' | 'company' | 'company_agent' | 'admin' | 'agent' | 'furniture_vendor' | 'marketing';
      };
    }
  }
}
