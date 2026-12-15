import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { CAPTURE_FILE } from '../src/services/mail.service.js';
import { hashCode } from '../src/services/otp.service.js';
import { createKit, eq, errCode, PW, prisma } from './lib/testkit.js';

const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const mail = (label) => `test.otp.${label}.${stamp}@example.com`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const wrongOf = (code) => (code === '000000' ? '111111' : '000000');
const SECRET_KEY = /"(passwordHash|codeHash|resetTokenHash|resetToken|tokenVersion|otpCodes?)"\s*:/;

async function mailsTo(to) {
    try {
        const text = await readFile(CAPTURE_FILE, 'utf8');
        return text.split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((m) => m.to === to);
    } catch {
        return [];
    }
}

async function waitForMails(to, count, timeout = 5000) {
    const end = Date.now() + timeout;
    for (; ;) {
        const list = await mailsTo(to);
        if (list.length >= count || Date.now() > end) return list;
        await sleep(100);
    }
}

const codeOf = async (to, count) => (await waitForMails(to, count)).at(-1)?.code;
const rowsOf = (userId, purpose = 'VERIFY_EMAIL') => prisma.otpCode.findMany({ where: { userId, purpose }, orderBy: { id: 'asc' } });
const backdate = (userId, seconds = 120) =>
    prisma.otpCode.updateMany({ where: { userId }, data: { createdAt: new Date(Date.now() - seconds * 1000) } });
const verify = (email, code) => call('POST', '/auth/verify-email', { body: { email, code } });
const login = (email, password = PW) => call('POST', '/auth/login', { body: { email, password } });

async function signUp(label) {
    const email = mail(label);
    const r = await call('POST', '/auth/register', { body: { email, password: PW, fullName: `Otp ${label}` } });
    const [first] = await waitForMails(email, 1);
    const user = await prisma.user.findUnique({ where: { email } });
    return { email, r, code: first?.code, user };
}

async function cleanup() {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'test.otp.' } } });
}

async function main() {
    section('0. Preflight');
    const pre = await signUp('pre');
    if (!pre.code) {
        throw new Error('No captured mail found. Start the server with: npm run dev:capture (not npm run dev)');
    }
    check(pre.r.status === 201, 'registration works and the capture transport recorded a mail');

    section('1. Registration');
    check(pre.r.json?.data?.verificationRequired === true && pre.r.json.data.emailSent === true, 'the response says verification is required and the email was sent');
    check(!pre.r.setCookie.some((h) => h.startsWith('token=')), 'registration does not issue an authenticated cookie');
    check(pre.user.emailVerifiedAt === null && pre.user.role === 'CUSTOMER' && pre.user.tokenVersion === 0, 'the account is an unverified CUSTOMER');
    check(/^\d{6}$/.test(pre.code), 'the emailed code is exactly 6 digits');
    check(!pre.r.text.includes(pre.code) && !/codeHash|resetToken|passwordHash/.test(pre.r.text), 'the response never contains the code, a hash or a token');
    const [row] = await rowsOf(pre.user.id);
    check(
        row.codeHash !== pre.code && row.codeHash !== sha256(pre.code) && row.codeHash === hashCode(pre.user.id, 'VERIFY_EMAIL', pre.code) && row.codeHash.length === 64,
        'the database stores a keyed HMAC hash, not the code and not a plain SHA-256',
    );
    check(row.expiresAt.getTime() - row.createdAt.getTime() === 5 * 60 * 1000 && row.attempts === 0 && row.usedAt === null, 'the code expires in exactly 5 minutes with 0 attempts');
    let r = await call('POST', '/auth/register', { body: { email: pre.email, password: PW, fullName: 'Again' } });
    check(r.status === 409 && errCode(r) === 'EMAIL_TAKEN', 'registering the same email again is refused (409)');

    section('2. Login before verification');
    r = await login(pre.email);
    check(r.status === 403 && errCode(r) === 'EMAIL_NOT_VERIFIED' && !r.setCookie.some((h) => h.startsWith('token=')), 'an unverified customer cannot log in (403 EMAIL_NOT_VERIFIED, no cookie)');
    r = await login(pre.email, 'Wrong@12345');
    check(r.status === 401, 'a wrong password is still 401');

    section('3. Wrong, malformed and generic responses');
    r = await verify(pre.email, wrongOf(pre.code));
    check(r.status === 400 && errCode(r) === 'OTP_INVALID', 'a wrong code -> 400 OTP_INVALID');
    check((await rowsOf(pre.user.id))[0].attempts === 1, 'the failed attempt is counted (1)');
    for (const bad of ['12345', '1234567', 'abcdef', '12 456', '']) {
        r = await verify(pre.email, bad);
        check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR', `the malformed code "${bad}" is a validation error`);
    }
    const unknown = await verify(mail('nobody'), '123456');
    const known = await verify(pre.email, wrongOf(pre.code));
    check(
        unknown.status === known.status && eq(unknown.json, known.json),
        'an unknown email and a known email with a wrong code get an identical response',
    );

    section('4. Correct code, single use, then login');
    r = await verify(pre.email, pre.code);
    check(r.status === 200 && r.json?.data?.verified === true && !r.setCookie.some((h) => h.startsWith('token=')), 'the correct code verifies the email (and creates no session)');
    const verified = await prisma.user.findUnique({ where: { email: pre.email } });
    check(verified.emailVerifiedAt !== null, 'emailVerifiedAt is set');
    r = await verify(pre.email, pre.code);
    check(r.status === 400 && errCode(r) === 'OTP_INVALID', 'the same code cannot be used twice');
    r = await login(pre.email);
    check(r.status === 200 && r.setCookie.some((h) => h.startsWith('token=')), 'after verification the customer can log in');

    section('5. Five wrong attempts lock the code');
    const lock = await signUp('lock');
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push((await verify(lock.email, wrongOf(lock.code))).status);
    check(statuses.every((s) => s === 400), 'five wrong attempts are all rejected');
    const [locked] = await rowsOf(lock.user.id);
    check(locked.attempts === 5 && locked.usedAt !== null, 'the fifth wrong attempt invalidates the code');
    r = await verify(lock.email, lock.code);
    check(r.status === 400 && errCode(r) === 'OTP_INVALID', 'even the correct code is refused afterwards');
    check((await prisma.user.findUnique({ where: { email: lock.email } })).emailVerifiedAt === null, 'the account stays unverified');

    section('6. Expired code');
    const exp = await signUp('exp');
    await prisma.otpCode.updateMany({ where: { userId: exp.user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    r = await verify(exp.email, exp.code);
    check(r.status === 400 && errCode(r) === 'OTP_INVALID', 'an expired code is rejected with the same generic error');

    section('7. Resend: cooldown, replacement, hourly limit');
    const rs = await signUp('resend');
    r = await call('POST', '/auth/resend-verification', { body: { email: rs.email } });
    check(r.status === 200 && r.json.data.retryAfterSeconds === 60, 'resend answers 200 with retryAfterSeconds 60');
    await sleep(900);
    check((await mailsTo(rs.email)).length === 1 && (await rowsOf(rs.user.id)).length === 1, 'within 60 seconds no new code is created and no new mail is sent');
    await backdate(rs.user.id, 61);
    r = await call('POST', '/auth/resend-verification', { body: { email: rs.email } });
    const newCode = await codeOf(rs.email, 2);
    check(r.status === 200 && (await mailsTo(rs.email)).length === 2, 'after 60 seconds a new code is sent');
    r = await verify(rs.email, rs.code);
     check(r.status === 400 || newCode === rs.code, 'the previous code no longer works');
    const active = (await rowsOf(rs.user.id)).filter((x) => !x.usedAt);
    check(active.length === 1, 'exactly one active code exists');
    r = await verify(rs.email, newCode);
    check(r.status === 200, 'the new code verifies the email');

    const hr = await signUp('hourly');
    await backdate(hr.user.id, 120);
    await prisma.otpCode.createMany({
        data: Array.from({ length: 4 }, (_, i) => ({
            userId: hr.user.id,
            purpose: 'VERIFY_EMAIL',
            codeHash: 'x',
            expiresAt: new Date(Date.now() - 1000),
            usedAt: new Date(),
            createdAt: new Date(Date.now() - (200 + i * 60) * 1000),
        })),
    });
    await call('POST', '/auth/resend-verification', { body: { email: hr.email } });
    await sleep(900);
    check((await rowsOf(hr.user.id)).length === 5 && (await mailsTo(hr.email)).length === 1, 'after 5 codes in an hour no further code is created or sent');

    section('8. Generic responses for unknown accounts');
    const known1 = await call('POST', '/auth/resend-verification', { body: { email: rs.email } });
    const unknown1 = await call('POST', '/auth/resend-verification', { body: { email: mail('ghost') } });
    check(known1.status === 200 && eq(known1.json, unknown1.json), 'resend-verification answers identically for known and unknown emails');
    const known2 = await call('POST', '/auth/forgot-password', { body: { email: rs.email } });
    const unknown2 = await call('POST', '/auth/forgot-password', { body: { email: mail('ghost') } });
    check(known2.status === 200 && eq(known2.json, unknown2.json), 'forgot-password answers identically for known and unknown emails');
    await sleep(500);
    check((await mailsTo(mail('ghost'))).length === 0, 'no mail is sent for an unknown email');

    section('9. Concurrency');
    const cv = await signUp('concverify');
    const parallel = await Promise.all(Array.from({ length: 5 }, () => verify(cv.email, cv.code)));
    check(parallel.filter((x) => x.status === 200).length === 1 && parallel.filter((x) => x.status === 400).length === 4, '5 parallel correct submissions: exactly one succeeds');
    const bf = await signUp('brute');
    const guesses = await Promise.all(Array.from({ length: 10 }, () => verify(bf.email, wrongOf(bf.code))));
    const [bruteRow] = await rowsOf(bf.user.id);
    check(guesses.every((x) => x.status === 400) && bruteRow.attempts === 5 && bruteRow.usedAt !== null, '10 parallel wrong guesses count at most 5 attempts and lock the code');
    check((await verify(bf.email, bf.code)).status === 400, 'the correct code no longer works after the lock');
    const cr = await signUp('concresend');
    await backdate(cr.user.id, 61);
    await Promise.all(Array.from({ length: 4 }, () => call('POST', '/auth/resend-verification', { body: { email: cr.email } })));
    await sleep(1200);
    const crRows = await rowsOf(cr.user.id);
    check(crRows.filter((x) => !x.usedAt).length === 1 && crRows.length === 2, '4 parallel resends create only one new code and leave one active code');

    section('10. Forgot password and reset');
    const fp = await signUp('forgot');
    await verify(fp.email, fp.code);
    const oldSession = await login(fp.email);
    const oldCookie = kit.cookieFrom(oldSession.setCookie);
    let sent = 1;
    const cycle = async () => {
        await backdate(fp.user.id, 120);
        await call('POST', '/auth/forgot-password', { body: { email: fp.email } });
        sent += 1;
        const code = await codeOf(fp.email, sent);
        return { code, row: (await rowsOf(fp.user.id, 'RESET_PASSWORD')).at(-1) };
    };

    let c = await cycle();
    check(/^\d{6}$/.test(c.code) && c.row.codeHash === hashCode(fp.user.id, 'RESET_PASSWORD', c.code), 'a reset code is emailed and stored as an HMAC');
    r = await call('POST', '/auth/forgot-password/verify', { body: { email: fp.email, code: wrongOf(c.code) } });
    check(r.status === 400 && errCode(r) === 'OTP_INVALID', 'a wrong reset code is rejected');
    r = await call('POST', '/auth/forgot-password/verify', { body: { email: fp.email, code: c.code } });
    const token = r.json?.data?.resetToken;
    check(r.status === 200 && typeof token === 'string' && token.length >= 40 && eq(Object.keys(r.json.data), ['resetToken']), 'the correct code returns only a reset token');
    const afterVerify = (await rowsOf(fp.user.id, 'RESET_PASSWORD')).at(-1);
    check(afterVerify.resetTokenHash === sha256(token) && afterVerify.resetTokenHash !== token && afterVerify.usedAt === null, 'only the hash of the reset token is stored, and it is not used yet');
    r = await call('POST', '/auth/forgot-password/verify', { body: { email: fp.email, code: c.code } });
    check(r.status === 400, 'the reset code cannot issue a second token');
    r = await call('POST', '/auth/reset-password', { body: { resetToken: token, newPassword: 'short' } });
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR', 'the password policy is enforced');
    r = await call('POST', '/auth/reset-password', { body: { resetToken: 'x'.repeat(43), newPassword: 'Brand@New123' } });
    check(r.status === 400 && errCode(r) === 'RESET_TOKEN_INVALID', 'an invalid reset token is rejected');

    const race = await Promise.all([
        call('POST', '/auth/reset-password', { body: { resetToken: token, newPassword: 'Winner@One111' } }),
        call('POST', '/auth/reset-password', { body: { resetToken: token, newPassword: 'Winner@Two222' } }),
    ]);
    check(race.map((x) => x.status).sort().join() === '200,400', 'two concurrent resets: exactly one succeeds');
    const winner = race[0].status === 200 ? 'Winner@One111' : 'Winner@Two222';
    check((await prisma.user.findUnique({ where: { email: fp.email } })).tokenVersion === 1, 'tokenVersion was incremented exactly once');
    r = await call('GET', '/auth/me', { cookie: oldCookie });
    check(r.status === 401, 'a session issued before the reset is invalidated');
    check((await login(fp.email)).status === 401, 'the old password no longer works');
    check((await login(fp.email, winner)).status === 200, 'the new password works');
    r = await call('POST', '/auth/reset-password', { body: { resetToken: token, newPassword: 'Another@Pass333' } });
    check(r.status === 400 && errCode(r) === 'RESET_TOKEN_INVALID', 'a used reset token cannot be reused');

    c = await cycle();
    r = await call('POST', '/auth/forgot-password/verify', { body: { email: fp.email, code: c.code } });
    await prisma.otpCode.updateMany({ where: { resetTokenHash: sha256(r.json.data.resetToken) }, data: { resetTokenExpiresAt: new Date(Date.now() - 1000) } });
    const expired = await call('POST', '/auth/reset-password', { body: { resetToken: r.json.data.resetToken, newPassword: 'Expired@Pass444' } });
    check(expired.status === 400 && errCode(expired) === 'RESET_TOKEN_INVALID', 'an expired reset token is rejected');

    c = await cycle();
    await prisma.otpCode.updateMany({ where: { userId: fp.user.id, purpose: 'RESET_PASSWORD', usedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    r = await call('POST', '/auth/forgot-password/verify', { body: { email: fp.email, code: c.code } });
    check(r.status === 400 && errCode(r) === 'OTP_INVALID', 'an expired reset code is rejected');

    const unv = await signUp('unverifiedreset');
    await backdate(unv.user.id, 120);
    await call('POST', '/auth/forgot-password', { body: { email: unv.email } });
    const unvCode = await codeOf(unv.email, 2);
    r = await call('POST', '/auth/forgot-password/verify', { body: { email: unv.email, code: unvCode } });
    r = await call('POST', '/auth/reset-password', { body: { resetToken: r.json.data.resetToken, newPassword: 'Fresh@Pass555' } });
    check(r.status === 200 && (await prisma.user.findUnique({ where: { email: unv.email } })).emailVerifiedAt !== null, 'a successful reset also proves ownership of the email (unverified account becomes verified)');

    section('11. Password change in the profile');
    const pc = await kit.makeCustomer(mail('profile'), 'Otp Profile');
    r = await call('PATCH', '/users/me/password', { cookie: pc.cookie, body: { currentPassword: PW, newPassword: 'Changed@Pass666' } });
    const freshCookie = kit.cookieFrom(r.setCookie);
    check(r.status === 200 && Boolean(freshCookie), 'the password change succeeds and issues a fresh cookie');
    check((await call('GET', '/auth/me', { cookie: pc.cookie })).status === 401, 'the old session is invalidated');
    check((await call('GET', '/auth/me', { cookie: freshCookie })).status === 200, 'the fresh session works');
    check((await prisma.user.findUnique({ where: { id: pc.id } })).tokenVersion === 1, 'tokenVersion is 1');

    section('12. Existing accounts and the admin view');
    for (const [email, password] of [['admin@example.com', 'Admin@12345'], ['an.nguyen@example.com', 'Customer@12345']]) {
        check((await login(email, password)).status === 200, `the seeded account ${email} can still log in`);
    }
    const admin = await kit.makeAdmin(mail('admin'), 'Otp Admin');
    r = await call('GET', `/admin/users?search=${stamp}&limit=50`, { cookie: admin.cookie });
    check(r.status === 200 && r.json.data.every((u) => 'emailVerifiedAt' in u), 'the admin list shows the email verification status');
    check(!SECRET_KEY.test(r.text) && r.json.data.every((u) => !('passwordHash' in u)), 'the admin list never contains password hashes, codes or reset tokens');
    r = await call('GET', `/admin/users/${fp.user.id}`, { cookie: admin.cookie });
    check(r.status === 200 && !SECRET_KEY.test(r.text) && r.json.data.user.emailVerifiedAt !== null, 'the admin detail shows the status and no secrets');

    section('13. IP limit (optional)');
    if (process.env.RUN_IP_LIMIT_TEST === '1') {
        const limit = Number(process.env.OTP_IP_LIMIT || 1000);
        let blocked = false;
        for (let i = 0; i < limit + 5 && !blocked; i++) {
            blocked = (await call('POST', '/auth/resend-verification', { body: { email: mail('iplimit') } })).status === 429;
        }
        check(blocked, `the OTP endpoints answer 429 after ${limit} requests from one IP`);
    } else {
        console.log('  SKIP  IP limit test (see instructions: RUN_IP_LIMIT_TEST=1 with OTP_IP_LIMIT set on the server)');
    }
}

kit.run(main, cleanup);