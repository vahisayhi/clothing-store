import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ALGORITHM = 'HS256';

// The token only carries the user id (as "sub"). Role and active status are
// always read fresh from the database, so changes apply immediately.
export function signToken(userId) {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: String(userId),
    expiresIn: `${env.JWT_EXPIRES_DAYS}d`,
  });
}

// Throws if the token is invalid, tampered with, or expired.
export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
}