// authenticate: the user must be logged in. Sets req.user.
// requireRole / requireAdmin: the user must also have the right role.
// Authorization is enforced here on the server; hiding buttons in React is not security.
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
  const user = Number.isInteger(userId)
    ? await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect })
    : null;

  // The user may have been deactivated or deleted since the token was issued
  if (!user || !user.isActive) {
    clearAuthCookie(res);
    throw ApiError.unauthorized('Your session is no longer valid. Please log in again.', 'SESSION_INVALID');
  }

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