// backend/scripts/test-profile.js
// Run (with the server running in another terminal): npm run test:profile
// Creates two temporary users, tests profile / password / categories / styles, then deletes them.

import bcrypt from 'bcryptjs';
import { prisma } from '../src/prisma/client.js';
import { registerVerified } from './lib/session.js';
const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
const stamp = Date.now();
const emailA = `test.profile.a.${stamp}@example.com`;
const emailB = `test.profile.b.${stamp}@example.com`;
const password = 'Test@12345';
const newPassword = 'NewPass@67890';

let failures = 0;
const pass = (message) => console.log(`  PASS  ${message}`);
const fail = (message) => {
  failures++;
  console.log(`  FAIL  ${message}`);
};
const check = (condition, message) => (condition ? pass(message) : fail(message));

async function call(method, path, { body, cookie } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json, setCookie: response.headers.getSetCookie?.() ?? [] };
}

const cookieFrom = (setCookie) => {
  const header = setCookie.find((h) => h.startsWith('token='));
  return header ? header.split(';')[0] : null;
};

const sameKeys = (object, keys) => JSON.stringify(Object.keys(object).sort()) === JSON.stringify([...keys].sort());

async function main() {
  console.log(`Testing ${BASE}\n`);
  let r;

  // ───────────── 1. Categories and styles (public) ─────────────
  console.log('1. Categories and styles are public');
  r = await call('GET', '/categories');
  const categories = r.json?.data;
  check(r.status === 200 && r.json?.success === true && Array.isArray(categories) && categories.length > 0,
    'GET /categories works without logging in and returns a list');
  check(categories?.every((c) => sameKeys(c, ['id', 'name', 'slug', 'description', 'imageUrl', 'outfitSlot', 'productCount'])),
    'every category has exactly the public fields (no createdAt / updatedAt)');
  check(!JSON.stringify(r.json).match(/passwordHash|updatedAt|createdAt/), 'the categories response contains no sensitive or admin fields');

  const tshirts = categories?.find((c) => c.slug === 't-shirts') ?? categories?.[0];
  const activeInCategory = await prisma.product.count({ where: { categoryId: tshirts.id, isActive: true } });
  check(tshirts.productCount === activeInCategory,
    `productCount for "${tshirts.name}" counts active products only (${activeInCategory})`);

  const again = await call('GET', '/categories');
  check(JSON.stringify(again.json?.data?.map((c) => c.id)) === JSON.stringify(categories?.map((c) => c.id)),
    'the category order is identical on repeated requests');
  r = await call('GET', '/categories', { cookie: 'token=garbage' });
  check(r.status === 200, 'GET /categories still works when the request carries an invalid cookie');

  r = await call('GET', '/styles');
  const styles = r.json?.data;
  check(r.status === 200 && r.json?.success === true && Array.isArray(styles) && styles.length > 0,
    'GET /styles works without logging in and returns a list');
  check(styles?.every((s) => sameKeys(s, ['id', 'name', 'slug', 'description', 'productCount'])),
    'every style has exactly the public fields');
  const style = styles?.[0];
  const activeWithStyle = await prisma.productStyle.count({ where: { styleId: style.id, product: { isActive: true } } });
  check(style.productCount === activeWithStyle, `productCount for style "${style.name}" counts active products only (${activeWithStyle})`);
  const againStyles = await call('GET', '/styles');
  check(JSON.stringify(againStyles.json?.data?.map((s) => s.id)) === JSON.stringify(styles?.map((s) => s.id)),
    'the style order is identical on repeated requests');

  // ───────────── 2. Profile requires login ─────────────
  console.log('\n2. Profile endpoints require login');
  r = await call('GET', '/users/me');
  check(r.status === 401, 'GET /users/me without a cookie returns 401');
  r = await call('PATCH', '/users/me', { body: { fullName: 'Nobody' } });
  check(r.status === 401, 'PATCH /users/me without a cookie returns 401');
  r = await call('PATCH', '/users/me/password', { body: { currentPassword: password, newPassword } });
  check(r.status === 401, 'PATCH /users/me/password without a cookie returns 401');

  // ───────────── 3. Read profile ─────────────
  console.log('\n3. Read profile');
  const cookieA = (await registerVerified(emailA, password, 'Profile Tester')).cookie;
  const cookieB = (await registerVerified(emailB, password, 'Bystander User')).cookie;
  check(Boolean(cookieA && cookieB), 'two temporary users were created');

  r = await call('GET', '/users/me', { cookie: cookieA });
  check(r.status === 200 && r.json?.data?.user?.email === emailA && r.json.data.user.fullName === 'Profile Tester',
    'GET /users/me returns the logged-in user');
  check(!JSON.stringify(r.json).includes('passwordHash'), 'the profile response never contains passwordHash');
  const before = await prisma.user.findUnique({ where: { email: emailA } });

  // ───────────── 4. Update profile (valid) ─────────────
  console.log('\n4. Update profile with valid data');
  r = await call('PATCH', '/users/me', {
    cookie: cookieA,
    body: { fullName: '  New Name  ', phone: '0987654321', defaultAddress: '  99 Test Street, Hanoi  ' },
  });
  const u = r.json?.data?.user;
  check(r.status === 200 && u?.fullName === 'New Name' && u?.phone === '0987654321' && u?.defaultAddress === '99 Test Street, Hanoi',
    'all three fields are updated and trimmed');
  r = await call('GET', '/users/me', { cookie: cookieA });
  check(r.json?.data?.user?.fullName === 'New Name' && r.json.data.user.phone === '0987654321', 'the changes persist');

  r = await call('PATCH', '/users/me', { cookie: cookieA, body: { fullName: 'Only Name Changed' } });
  check(r.status === 200 && r.json?.data?.user?.phone === '0987654321' && r.json.data.user.defaultAddress === '99 Test Street, Hanoi',
    'a partial update leaves the other fields unchanged');

  r = await call('PATCH', '/users/me', { cookie: cookieA, body: { phone: '', defaultAddress: null } });
  check(r.status === 200 && r.json?.data?.user?.phone === null && r.json.data.user.defaultAddress === null,
    'an empty string or null clears the phone and the address');

  // ───────────── 5. Update profile (invalid) ─────────────
  console.log('\n5. Update profile with invalid data');
  const invalidBodies = [
    ['an empty body', {}],
    ['a one-letter name', { fullName: 'A' }],
    ['a whitespace-only name', { fullName: '    ' }],
    ['a name that is not text', { fullName: 123 }],
    ['an invalid phone number', { phone: '12345' }],
    ['a too-short address', { defaultAddress: 'abc' }],
    ['a too-long address', { defaultAddress: 'x'.repeat(301) }],
  ];
  for (const [label, body] of invalidBodies) {
    r = await call('PATCH', '/users/me', { cookie: cookieA, body });
    check(r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR', `${label} is rejected with 400`);
  }
  r = await call('PATCH', '/users/me', { cookie: cookieA, body: { phone: '12345' } });
  check(r.json?.error?.details?.[0]?.field === 'phone', 'the validation error names the failing field');

  // ───────────── 6. Protected fields ─────────────
  console.log('\n6. Protected fields cannot be changed through the profile API');
  r = await call('PATCH', '/users/me', {
    cookie: cookieA,
    body: {
      fullName: 'Still Me',
      email: 'hacker@example.com',
      role: 'ADMIN',
      isActive: false,
      id: 999999,
      createdAt: '2000-01-01T00:00:00.000Z',
      passwordHash: 'x',
    },
  });
  check(r.status === 200 && r.json?.data?.user?.fullName === 'Still Me', 'the allowed field is saved and the protected ones are ignored');
  check(r.json?.data?.user?.email === emailA && r.json.data.user.role === 'CUSTOMER' && r.json.data.user.isActive === true,
    'the response still shows the original email, role and active status');
  const after = await prisma.user.findUnique({ where: { email: emailA } });
  check(
    after && after.id === before.id && after.role === 'CUSTOMER' && after.isActive === true &&
    after.createdAt.getTime() === before.createdAt.getTime() && after.passwordHash === before.passwordHash,
    'the database row keeps its id, role, isActive, createdAt and password hash',
  );
  check((await prisma.user.findUnique({ where: { email: 'hacker@example.com' } })) === null, 'no account with the attempted new email exists');
  r = await call('PATCH', '/users/me', { cookie: cookieA, body: { role: 'ADMIN' } });
  check(r.status === 400, 'a body containing only protected fields is rejected with 400');
  r = await call('GET', '/admin/ping', { cookie: cookieA });
  check(r.status === 403, 'the user is still not an admin');

  // ───────────── 7. Only the logged-in user is updated ─────────────
  console.log('\n7. Only the logged-in user is updated');
  const bystander = await prisma.user.findUnique({ where: { email: emailB } });
  check(bystander?.fullName === 'Bystander User', 'the other user was not affected by user A\'s updates');

  // ───────────── 8. Change password ─────────────
  console.log('\n8. Change password');
  r = await call('PATCH', '/users/me/password', { cookie: cookieA, body: { currentPassword: 'Wrong@12345', newPassword } });
  check(r.status === 400 && r.json?.error?.code === 'INVALID_CURRENT_PASSWORD' && r.json.error.details?.[0]?.field === 'currentPassword',
    'a wrong current password returns 400 INVALID_CURRENT_PASSWORD for the right field');
  r = await call('GET', '/users/me', { cookie: cookieA });
  check(r.status === 200, 'a wrong current password does not log the user out (not a 401)');

  const badNewPasswords = [
    ['a new password that is too short', { currentPassword: password, newPassword: 'Ab1' }],
    ['a new password without a number', { currentPassword: password, newPassword: 'OnlyLetters' }],
    ['a new password without a letter', { currentPassword: password, newPassword: '1234567890' }],
    ['a new password equal to the current one', { currentPassword: password, newPassword: password }],
    ['a missing current password', { newPassword }],
    ['a missing new password', { currentPassword: password }],
  ];
  for (const [label, body] of badNewPasswords) {
    r = await call('PATCH', '/users/me/password', { cookie: cookieA, body });
    check(r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR', `${label} is rejected with 400`);
  }
  const unchanged = await prisma.user.findUnique({ where: { email: emailA } });
  check(unchanged.passwordHash === before.passwordHash, 'none of the rejected attempts changed the stored password');

  r = await call('PATCH', '/users/me/password', { cookie: cookieA, body: { currentPassword: password, newPassword } });
  check(r.status === 200 && r.json?.success === true, 'the correct current password and a valid new one return 200');
  const refreshedCookie = cookieFrom(r.setCookie);
  check(Boolean(refreshedCookie), 'the password change issues a fresh session cookie');
  check(!JSON.stringify(r.json).includes('passwordHash'), 'the change-password response contains no password data');
  const changed = await prisma.user.findUnique({ where: { email: emailA } });
  check(changed.passwordHash !== before.passwordHash && changed.passwordHash.startsWith('$2'), 'a new bcrypt hash was stored');
  check((await bcrypt.compare(newPassword, changed.passwordHash)) && !(await bcrypt.compare(password, changed.passwordHash)),
    'the stored hash matches the new password and no longer the old one');

  r = await call('POST', '/auth/login', { body: { email: emailA, password } });
  check(r.status === 401, 'logging in with the OLD password now fails');
  r = await call('POST', '/auth/login', { body: { email: emailA, password: newPassword } });
  check(r.status === 200 && r.json?.data?.user?.email === emailA, 'logging in with the NEW password works');
  r = await call('GET', '/users/me', { cookie: cookieA });
  check(r.status === 401, 'the old session is invalidated by the password change');
  r = await call('GET', '/users/me', { cookie: refreshedCookie });
  check(r.status === 200, 'the fresh session works');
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
    await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } }); // remove temporary users
    await prisma.$disconnect();
    if (failures > 0) process.exitCode = 1;
  });