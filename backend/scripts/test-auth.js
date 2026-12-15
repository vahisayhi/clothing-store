// backend/scripts/test-auth.js
// Run (with the server running in another terminal): npm run test:auth
// Creates one temporary user, tests the auth module, then deletes that user.

import { prisma } from '../src/prisma/client.js';
import { registerVerified } from './lib/session.js';
const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
const stamp = Date.now();
const mixedEmail = `Test.Auth.${stamp}@Example.COM`; // mixed case on purpose
const email = mixedEmail.toLowerCase();
const password = 'Test@12345';

let failures = 0;
const pass = (message) => console.log(`  PASS  ${message}`);
const fail = (message) => {
  failures++;
  console.log(`  FAIL  ${message}`);
};
const check = (condition, message) => (condition ? pass(message) : fail(message));

async function call(method, path, { body, rawBody, cookie, headers } = {}) {
  const hasBody = body !== undefined || rawBody !== undefined;
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json, setCookie: response.headers.getSetCookie?.() ?? [] };
}

// "token=abc; Path=/; HttpOnly" -> "token=abc"
const cookieFrom = (setCookie) => {
  const header = setCookie.find((h) => h.startsWith('token='));
  return header ? header.split(';')[0] : null;
};

async function main() {
  console.log(`Testing ${BASE}\n`);
  let r;

  console.log('1. Server basics');
  r = await call('GET', '/health');
  check(r.status === 200 && r.json?.data?.database === 'up', 'GET /health returns 200 and the database is up');
  r = await call('GET', '/does-not-exist');
  check(r.status === 404 && r.json?.success === false, 'unknown route returns a JSON 404');
  r = await call('POST', '/auth/login', { rawBody: '{ not json' });
  check(r.status === 400 && r.json?.error?.code === 'INVALID_JSON', 'malformed JSON returns 400 INVALID_JSON');
  r = await call('POST', '/auth/login', { rawBody: 'email=a', headers: { 'Content-Type': 'text/plain' } });
  check(r.status === 415, 'a non-JSON content type is rejected with 415');

  console.log('\n2. Registration validation');
  r = await call('POST', '/auth/register', { body: {} });
  check(
    r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR' && r.json.error.details.length >= 3,
    'an empty body is rejected with a message per field',
  );
  r = await call('POST', '/auth/register', { body: { email: 'not-an-email', password, fullName: 'Tester' } });
  check(r.status === 400, 'an invalid email is rejected');
  r = await call('POST', '/auth/register', { body: { email, password: 'password', fullName: 'Tester' } });
  check(r.status === 400, 'a password without a number is rejected');
  r = await call('POST', '/auth/register', { body: { email, password: 'Ab1', fullName: 'Tester' } });
  check(r.status === 400, 'a password shorter than 8 characters is rejected');
  r = await call('POST', '/auth/register', { body: { email, password, fullName: 'Tester', phone: '12345' } });
  check(r.status === 400, 'an invalid phone number is rejected');

  console.log('\n3. Registration');
  r = await call('POST', '/auth/register', {
    body: { email: mixedEmail, password, fullName: '  Test User  ', phone: '0912345678', role: 'ADMIN' },
  });
  check(r.status === 201 && r.json?.success === true, 'valid registration returns 201');
  check(r.json?.data?.user?.email === email, 'the email is stored in lowercase');
  check(r.json?.data?.user?.fullName === 'Test User', 'the full name is trimmed');
  check(r.json?.data?.user?.role === 'CUSTOMER', 'a role sent by the client is ignored (stays CUSTOMER)');
  check(!JSON.stringify(r.json).includes('passwordHash'), 'the response never contains the password hash');
  const header = r.setCookie.find((h) => h.startsWith('token='));
  check(header === undefined, 'registration does not issue an auth cookie');
  r = await call('POST', '/auth/login', { body: { email: mixedEmail, password } });
  check(r.status === 403 && r.json?.error?.code === 'EMAIL_NOT_VERIFIED', 'an unverified customer cannot log in (403 EMAIL_NOT_VERIFIED)');
  await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
  r = await call('POST', '/auth/login', { body: { email: mixedEmail, password } });
  const loginHeader = r.setCookie.find((h) => h.startsWith('token='));
  check(Boolean(loginHeader) && /HttpOnly/i.test(loginHeader) && /SameSite=Lax/i.test(loginHeader), 'after verification, login sets an HttpOnly SameSite=Lax cookie');
  let cookie = cookieFrom(r.setCookie);
  const row = await prisma.user.findUnique({ where: { email } });
  check(Boolean(row) && row.passwordHash.startsWith('$2') && row.passwordHash !== password, 'the password is stored as a bcrypt hash');
  r = await call('POST', '/auth/register', { body: { email: mixedEmail, password, fullName: 'Duplicate' } });
  check(r.status === 409 && r.json?.error?.code === 'EMAIL_TAKEN', 'a duplicate email (any letter case) returns 409 EMAIL_TAKEN');

  console.log('\n4. Current user and logout');
  r = await call('GET', '/auth/me');
  check(r.status === 401, 'GET /auth/me without a cookie returns 401');
  r = await call('GET', '/auth/me', { cookie });
  check(r.status === 200 && r.json?.data?.user?.email === email, 'GET /auth/me with the cookie returns the user');
  r = await call('GET', '/auth/me', { cookie: 'token=garbage' });
  check(r.status === 401 && r.json?.error?.code === 'SESSION_EXPIRED', 'an invalid token returns 401 SESSION_EXPIRED');
  r = await call('POST', '/auth/logout', { cookie });
  const cleared = r.setCookie.find((h) => h.startsWith('token='));
  check(r.status === 200 && Boolean(cleared) && /Expires=Thu, 01 Jan 1970/i.test(cleared), 'logout clears the cookie');

  console.log('\n5. Login');
  const wrongPassword = await call('POST', '/auth/login', { body: { email, password: 'Wrong@12345' } });
  const unknownEmail = await call('POST', '/auth/login', { body: { email: 'nobody@example.com', password: 'Wrong@12345' } });
  check(
    wrongPassword.status === 401 &&
    unknownEmail.status === 401 &&
    wrongPassword.json?.error?.message === unknownEmail.json?.error?.message,
    'a wrong password and an unknown email give the same 401 message',
  );
  r = await call('POST', '/auth/login', { body: { email: mixedEmail, password } });
  check(r.status === 200 && r.json?.data?.user?.email === email, 'login works (email is case-insensitive)');
  cookie = cookieFrom(r.setCookie);
  check(Boolean(cookie), 'login sets the auth cookie');

  console.log('\n6. Authorization (role checks)');
  r = await call('GET', '/admin/ping');
  check(r.status === 401, 'GET /admin/ping as a guest returns 401');
  r = await call('GET', '/admin/ping', { cookie });
  check(r.status === 403, 'GET /admin/ping as a customer returns 403');
  r = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'Admin@12345' } });
  check(r.status === 200 && r.json?.data?.user?.role === 'ADMIN', 'the seeded admin can log in (if this fails, run: npm run db:seed)');
  r = await call('GET', '/admin/ping', { cookie: cookieFrom(r.setCookie) });
  check(r.status === 200, 'GET /admin/ping as an admin returns 200');

  console.log('\n7. Role and status are read from the database on every request');
  await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
  r = await call('GET', '/admin/ping', { cookie });
  check(r.status === 200, 'promoting a user to ADMIN takes effect without logging in again');
  await prisma.user.update({ where: { email }, data: { role: 'CUSTOMER' } });
  r = await call('GET', '/admin/ping', { cookie });
  check(r.status === 403, 'demoting the user takes effect immediately too');
  await prisma.user.update({ where: { email }, data: { isActive: false } });
  r = await call('GET', '/auth/me', { cookie });
  check(r.status === 401, 'a deactivated user with a valid cookie is rejected');
  r = await call('POST', '/auth/login', { body: { email, password } });
  check(r.status === 403 && r.json?.error?.code === 'ACCOUNT_DISABLED', 'a deactivated user cannot log in (403 ACCOUNT_DISABLED)');

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED. Copy this output and send it to me.`);
}

main()
  .catch((error) => {
    failures++;
    if (error?.cause?.code === 'ECONNREFUSED') {
      console.error(`\nCannot reach ${BASE}. Start the server first with: npm run dev`);
    } else {
      console.error('\nTest run crashed:', error);
    }
  })
  .finally(async () => {
    await prisma.user.deleteMany({ where: { email } }); // remove the temporary user
    await prisma.$disconnect();
    if (failures > 0) process.exitCode = 1;
  });