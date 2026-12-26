import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roleId: number;
  role: string;
  status: string;
  batchName: string | null;
  streakCount: number;
  lastPracticeDate: string | null;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: AppUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token' });
    return;
  }

  try {
    req.firebaseUser = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

export const loadAppUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.firebaseUser) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  try {
    const found = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        avatarUrl: users.avatarUrl,
        roleId: users.roleId,
        role: users.role,
        status: users.status,
        batchName: users.batchName,
        streakCount: users.streakCount,
        lastPracticeDate: users.lastPracticeDate,
      })
      .from(users)
      .where(eq(users.uid, req.firebaseUser.uid))
      .limit(1);

    if (!found[0]) {
      res.status(404).json({ error: 'Account profile not initialized. Please sync sign-in.' });
      return;
    }

    req.appUser = found[0];
    next();
  } catch (error) {
    console.error('Failed to load app user:', error);
    res.status(500).json({ error: 'Database query failed. Please try again later.' });
  }
};

export const requireRole = (...allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.appUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!allowedRoles.includes(req.appUser.role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient permissions for this action' });
      return;
    }
    if (req.appUser.role === 'teacher' && req.appUser.status !== 'approved') {
      res.status(403).json({ error: 'Your teacher account is pending administrator approval.' });
      return;
    }
    next();
  };
};
