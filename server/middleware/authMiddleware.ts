import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { PLATFORM_CONFIG } from '../config/platform.ts';

export interface AuthenticatedRequest extends Request {
  therapistId?: string;
}

export function signTherapistToken(therapistId: string): string {
  return jwt.sign({ sub: therapistId, role: 'therapist' }, PLATFORM_CONFIG.jwtSecret, {
    expiresIn: PLATFORM_CONFIG.jwtExpiresIn,
  });
}

export function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, PLATFORM_CONFIG.jwtSecret) as {
      sub?: string;
      role?: string;
    };
    if (!payload.sub || payload.role !== 'therapist') {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    req.therapistId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid token.' });
  }
}
