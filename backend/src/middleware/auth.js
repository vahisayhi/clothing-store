import { AUTH_COOKIE_NAME, clearAuthCookie } from '../config/cookies.js';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';
import { publicUserSelect } from '../utils/serializers.js';

export async function authenticate(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) throw ApiError.unauthorized('Please log in to continue.');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    clearAuthCookie(res);
    throw ApiError.unauthorized('Your session has expired. Please log in again.', 'SESSION_EXPIRED');
  }

  const userId = Number(payload.sub);
  const row = Number.isInteger(userId)
    ? await prisma.user.findUnique({ where: { id: userId }, select: { ...publicUserSelect, tokenVersion: true } })
    : null;

  if (!row || !row.isActive || row.tokenVersion !== (payload.tv ?? 0)) {
    clearAuthCookie(res);
    throw ApiError.unauthorized('Your session is no longer valid. Please log in again.', 'SESSION_INVALID');
  }

  const { tokenVersion, ...user } = row;
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
    next();
  };

export const requireAdmin = requireRole('ADMIN');