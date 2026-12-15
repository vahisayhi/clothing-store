import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { sendOtpMail } from './mail.service.js';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const MAX_SENDS_PER_HOUR = 5;

const HOUR_MS = 60 * 60 * 1000;
const TX = { maxWait: 5000, timeout: 10000 };

export const generateCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export const hashCode = (userId, purpose, code) =>
    createHmac('sha256', env.OTP_SECRET).update(`${userId}:${purpose}:${code}`).digest('hex');

export const hashResetToken = (token) => createHash('sha256').update(token).digest('hex');

function sameHash(a, b) {
    const left = Buffer.from(a, 'hex');
    const right = Buffer.from(b, 'hex');
    return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

const invalid = () =>
    new ApiError(400, 'OTP_INVALID', 'That code is incorrect or has expired. Check the code or request a new one.');

export async function issueOtp(userId, purpose) {
    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

        const now = Date.now();
        const latest = await tx.otpCode.findFirst({ where: { userId, purpose }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } });
        if (latest && now - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) return { throttled: true };

        const sentLastHour = await tx.otpCode.count({ where: { userId, purpose, createdAt: { gt: new Date(now - HOUR_MS) } } });
        if (sentLastHour >= MAX_SENDS_PER_HOUR) return { throttled: true };

        await tx.otpCode.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date(now) } });

        const code = generateCode();
        const row = await tx.otpCode.create({
            data: {
                userId,
                purpose,
                codeHash: hashCode(userId, purpose, code),
                createdAt: new Date(now),
                expiresAt: new Date(now + OTP_TTL_MS),
            },
            select: { id: true },
        });
        return { id: row.id, code };
    }, TX);
}

export async function deliver(email, purpose, issued) {
    try {
        await sendOtpMail({ to: email, purpose, code: issued.code });
        return true;
    } catch (error) {
        console.error(`[mail] could not send a ${purpose} code (${error?.code ?? error?.name ?? 'error'})`);
        await prisma.otpCode.deleteMany({ where: { id: issued.id } }).catch(() => { });
        return false;
    }
}

export async function requestOtp(email, purpose) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, isActive: true, emailVerifiedAt: true } });
    if (!user || !user.isActive) return;
    if (purpose === 'VERIFY_EMAIL' && user.emailVerifiedAt) return;

    const issued = await issueOtp(user.id, purpose);
    if (issued.throttled) return;
    deliver(email, purpose, issued).catch(() => { });
}

async function recordFailure(id) {
    await prisma.otpCode.updateMany({ where: { id, usedAt: null, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
    await prisma.otpCode.updateMany({ where: { id, usedAt: null, attempts: { gte: MAX_ATTEMPTS } }, data: { usedAt: new Date() } });
}

async function attempt(email, purpose, code, consume) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, isActive: true } });
    const userId = user?.isActive ? user.id : 0;
    const row = userId
        ? await prisma.otpCode.findFirst({ where: { userId, purpose, usedAt: null, verifiedAt: null }, orderBy: { createdAt: 'desc' } })
        : null;
    const submitted = hashCode(userId, purpose, code);

    if (!row) throw invalid();
    const now = new Date();
    const matches = sameHash(submitted, row.codeHash);
    if (row.expiresAt <= now || row.attempts >= MAX_ATTEMPTS) throw invalid();

    if (!matches) {
        await recordFailure(row.id);
        throw invalid();
    }

    const result = await consume(userId, row, now);
    if (!result) throw invalid();
    return result;
}

export async function verifyEmailCode(email, code) {
    await attempt(email, 'VERIFY_EMAIL', code, (userId, row, now) =>
        prisma.$transaction(async (tx) => {
            const { count } = await tx.otpCode.updateMany({
                where: { id: row.id, usedAt: null, expiresAt: { gt: now }, attempts: { lt: MAX_ATTEMPTS } },
                data: { usedAt: now },
            });
            if (count !== 1) return null;
            await tx.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { emailVerifiedAt: now } });
            return true;
        }, TX),
    );
}

export async function verifyResetCode(email, code) {
    return attempt(email, 'RESET_PASSWORD', code, async (userId, row, now) => {
        const resetToken = randomBytes(32).toString('base64url');
        const { count } = await prisma.otpCode.updateMany({
            where: { id: row.id, usedAt: null, verifiedAt: null, expiresAt: { gt: now }, attempts: { lt: MAX_ATTEMPTS } },
            data: {
                verifiedAt: now,
                resetTokenHash: hashResetToken(resetToken),
                resetTokenExpiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
            },
        });
        return count === 1 ? resetToken : null;
    });
}