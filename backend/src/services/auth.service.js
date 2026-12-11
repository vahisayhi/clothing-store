import bcrypt from 'bcryptjs';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';
import { toPublicUser } from '../utils/serializers.js';
import * as otp from './otp.service.js';

export const BCRYPT_ROUNDS = 10;

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const invalidReset = () =>
  new ApiError(400, 'RESET_TOKEN_INVALID', 'This reset session is invalid or has expired. Please start again.');

export async function register({ email, password, fullName, phone }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await prisma.user.create({
      data: { email, passwordHash, fullName, phone: phone ?? null, role: 'CUSTOMER' },
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw ApiError.conflict('An account with this email already exists.', 'EMAIL_TAKEN');
    }
    throw error;
  }

  const issued = await otp.issueOtp(user.id, 'VERIFY_EMAIL');
  const emailSent = issued.throttled ? false : await otp.deliver(email, 'VERIFY_EMAIL', issued);
  return { user: toPublicUser(user), emailSent };
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });

  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw ApiError.unauthorized('Incorrect email or password.', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated. Please contact support.', 'ACCOUNT_DISABLED');
  }

  if (!user.emailVerifiedAt) {
    throw ApiError.forbidden('Please verify your email before logging in.', 'EMAIL_NOT_VERIFIED');
  }

  return { user: toPublicUser(user), token: signToken(user.id, user.tokenVersion) };
}

export const verifyEmail = (email, code) => otp.verifyEmailCode(email, code);
export const requestVerification = (email) => otp.requestOtp(email, 'VERIFY_EMAIL');
export const requestPasswordReset = (email) => otp.requestOtp(email, 'RESET_PASSWORD');
export const verifyResetCode = (email, code) => otp.verifyResetCode(email, code);

export async function resetPassword({ resetToken, newPassword }) {
  const tokenHash = otp.hashResetToken(resetToken);
  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

  await prisma.$transaction(
    async (tx) => {
      const row = await tx.otpCode.findUnique({
        where: { resetTokenHash: tokenHash },
        select: { id: true, userId: true, user: { select: { isActive: true } } },
      });
      if (!row || !row.user.isActive) throw invalidReset();

      const now = new Date();
      const { count } = await tx.otpCode.updateMany({
        where: { id: row.id, usedAt: null, verifiedAt: { not: null }, resetTokenExpiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (count !== 1) throw invalidReset();

      await tx.user.update({ where: { id: row.userId }, data: { passwordHash, tokenVersion: { increment: 1 } } });
      await tx.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
      await tx.otpCode.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: now } });
    },
    { maxWait: 5000, timeout: 10000 },
  );
}