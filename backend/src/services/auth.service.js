// Business logic for registration and login. Knows nothing about HTTP or cookies.
import bcrypt from 'bcryptjs';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';
import { toPublicUser } from '../utils/serializers.js';

export const BCRYPT_ROUNDS = 10;

// Compared against when the email is unknown, so "no such user" takes about as long
// as "wrong password" and response time does not reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export async function register({ email, password, fullName, phone }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        email, // already trimmed + lowercased by the validator
        passwordHash,
        fullName,
        phone: phone ?? null,
        role: 'CUSTOMER', // never taken from the request
      },
    });
    return { user: toPublicUser(user), token: signToken(user.id) };
  } catch (error) {
    // The unique index on email is the source of truth (safe even if two requests race)
    if (error.code === 'P2002') {
      throw ApiError.conflict('An account with this email already exists.', 'EMAIL_TAKEN');
    }
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });

  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw ApiError.unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');
  }

  // Only revealed after the password is correct
  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated. Please contact support.', 'ACCOUNT_DISABLED');
  }

  return { user: toPublicUser(user), token: signToken(user.id) };
}