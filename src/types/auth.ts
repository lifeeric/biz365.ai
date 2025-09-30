import { Request } from 'express';
import { JWTPayload, AuthenticatedUser } from '../lib/jwt';

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  // Add convenience properties that match the JWT payload structure
  userId?: string;
  organizationId?: string;
}

// Helper function to extract user info from JWT payload
export const extractUserInfo = (payload: JWTPayload) => ({
  id: payload.userId,
  userId: payload.userId,
  organizationId: payload.orgId,
  orgId: payload.orgId,
  email: payload.email,
  firstName: payload.firstName,
  lastName: payload.lastName,
  role: payload.role,
});
