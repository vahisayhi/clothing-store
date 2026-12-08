// Business logic for the logged-in user's own profile. Knows nothing about HTTP.
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { publicUserSelect } from '../utils/serializers.js';
import { BCRYPT_ROUNDS } from './auth.service.js';

const EDITABLE_FIELDS = ['fullName', 'phone', 'defaultAddress'];

// userId always comes from the verified session (req.user.id), never from the request body or URL,
// so a user can only ever change their own row.
export async function updateProfile(userId, input) {
  const data = {};
  for (const field of EDITABLE_FIELDS) {
    if (input[field] !== undefined) data[field] = input[field]; // null is allowed: it clears the field
  }

  return prisma.user.update({
    where: { id: userId },
    data,
    select: publicUserSelect, // passwordHash is never selected
  });
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true },
  });
  if (!user) throw ApiError.unauthorized('Your session is no longer valid. Please log in again.', 'SESSION_INVALID');

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    // 400, not 401: the person IS logged in. A 401 would make the frontend think the session expired.
    throw ApiError.badRequest('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD', [
      { field: 'currentPassword', message: 'Current password is incorrect.' },
    ]);
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
}