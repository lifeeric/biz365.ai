import { AuthenticatedUser } from '../lib/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
