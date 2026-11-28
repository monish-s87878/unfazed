import { NextFunction, Response } from 'express';
import { EntitlementService } from '../services/entitlementService.ts';
import { FeatureKey } from '../types.ts';
import { AuthenticatedRequest } from './authMiddleware.ts';

export function requireEntitlement(featureKey: FeatureKey) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const therapistId = req.therapistId;
    if (!therapistId) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const decision = EntitlementService.canAccess(therapistId, featureKey);
    if (!decision.allowed) {
      res.status(403).json({
        error: decision.reason || 'Feature gated by subscription tier.',
        code: 'ENTITLEMENT_REQUIRED',
        entitlement: decision,
      });
      return;
    }

    next();
  };
}
