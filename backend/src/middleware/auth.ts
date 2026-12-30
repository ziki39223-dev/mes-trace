import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type UserRole = 'ADMIN' | 'ENGINEER' | 'OPERATOR';

interface DecodedToken {
  userId: number;
  email: string;
  role?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: DecodedToken;
    }
  }
}

export const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'secret', (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    const payload = decoded as DecodedToken;
    req.user = { ...payload, role: payload.role || 'OPERATOR' };
    next();
  });
};

/** 角色校验中间件：需在 authenticateToken 之后使用 */
export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = req.user?.role || 'OPERATOR';
    if (!roles.includes(role as UserRole)) {
      return res.status(403).json({
        error: `权限不足：需要角色 ${roles.join(' / ')}，当前角色 ${role}`,
      });
    }
    next();
  };
};
