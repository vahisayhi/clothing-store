// Run (server running in another terminal): npm run test:admin-users
// Uses ONLY temporary users ("test.ausr."). The seeded admin and demo customers are never modified.
// The "last active admin" rule is proven inside a transaction that is ALWAYS rolled back.
import { createKit, eq, errCode, field0, GHOST, PW, prisma, sameKeys, sameSet } from './lib/testkit.js';
import { applyUserUpdate } from '../src/services/adminUser.service.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const mail = (label) => `test.ausr.${label}.${stamp}@example.com`;
const USER_KEYS = ['id', 'email', 'fullName', 'phone', 'defaultAddress', 'role', 'isActive', 'emailVerifiedAt', 'createdAt', 'orderCount', 'savedOutfitCount'];
const ROLLBACK = new Error('ROLLBACK');

async function cleanup() {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.ausr.' } } });
}

async function main() {
  const adminA = await kit.makeAdmin(mail('a'), 'Ausr Admin A');
  const adminB = await kit.makeAdmin(mail('b'), 'Ausr Admin B');
  const c1 = await kit.makeCustomer(mail('c1'), 'Ausr Customer One');
  const c2 = await kit.makeCustomer(mail('c2'), 'Ausr Customer Two');
  const api = (method, path, body) => call(method, path, { body, cookie: adminA.cookie });
  const seedUsers = () => prisma.user.findMany({ where: { NOT: { email: { startsWith: 'test.ausr.' } } }, orderBy: { id: 'asc' }, select: { id: true, email: true, role: true, isActive: true } });
  const seedBefore = JSON.stringify(await seedUsers());

  section('1. Authorization (non-existent ids)');
  await kit.checkGuards([['GET', '/admin/users'], ['GET', `/admin/users/${GHOST}`], ['PATCH', `/admin/users/${GHOST}`, { isActive: true }]], c1.cookie);

  section('2. List and detail');
  let r = await api('GET', `/admin/users?search=${stamp}&limit=50`);
  check(r.status === 200 && sameSet(r.json?.data?.map((u) => u.id) ?? [], [adminA.id, adminB.id, c1.id, c2.id]), 'search finds the 4 temporary users');
  check(r.json.data.every((u) => sameKeys(u, USER_KEYS)) && eq(Object.keys(r.json.meta).sort(), ['limit', 'page', 'totalItems', 'totalPages']), 'list items have exactly the documented fields; meta is present');
  check(!/passwordHash|password/i.test(r.text), 'passwordHash (and any password field) is never returned');
  check(eq(r.json.data.map((u) => u.id), [c2.id, c1.id, adminB.id, adminA.id]), 'newest users first');
  r = await api('GET', `/admin/users?search=${stamp}&role=ADMIN`);
  check(sameSet(r.json?.data?.map((u) => u.id) ?? [], [adminA.id, adminB.id]), 'the role filter works');
  r = await api('GET', `/admin/users?search=${encodeURIComponent('Customer Two')}`);
  check(eq(r.json?.data?.map((u) => u.id), [c2.id]), 'search by name works (case-insensitive)');
  r = await api('GET', `/admin/users?search=${stamp}&limit=3&page=2`);
  check(r.json?.data?.length === 1 && r.json.meta.totalItems === 4 && r.json.meta.totalPages === 2, 'pagination: limit 3, page 2 -> 1 user, totalPages 2');
  for (const qs of ['page=0', 'limit=51', 'role=BOSS', 'isActive=maybe']) {
    const x = await api('GET', `/admin/users?${qs}`);
    check(x.status === 400 && errCode(x) === 'VALIDATION_ERROR', `?${qs} -> 400`);
  }
  r = await api('GET', `/admin/users/${c1.id}`);
  check(r.status === 200 && sameKeys(r.json?.data?.user, USER_KEYS) && r.json.data.user.email === c1.email && r.json.data.user.role === 'CUSTOMER' && !/password/i.test(r.text), 'GET /admin/users/:id returns the user without any password data');
  r = await api('GET', `/admin/users/${GHOST}`);
  check(r.status === 404 && errCode(r) === 'USER_NOT_FOUND', 'an unknown user -> 404 USER_NOT_FOUND');
  r = await api('GET', '/admin/users/abc');
  check(r.status === 400, 'a malformed id -> 400');

  section('3. Role and status changes');
  r = await api('PATCH', `/admin/users/${c1.id}`, { role: 'ADMIN' });
  check(r.status === 200 && r.json.data.user.role === 'ADMIN' && !/password/i.test(r.text), 'a customer is promoted to ADMIN');
  r = await call('GET', '/admin/ping', { cookie: c1.cookie });
  check(r.status === 200, 'the promoted user has admin access immediately (role is read from the database)');
  r = await api('PATCH', `/admin/users/${c1.id}`, { role: 'CUSTOMER' });
  check(r.json?.data?.user?.role === 'CUSTOMER', 'and is demoted again (other admins exist)');
  r = await call('GET', '/admin/ping', { cookie: c1.cookie });
  check(r.status === 403, 'the demotion takes effect immediately');

  r = await api('PATCH', `/admin/users/${c2.id}`, { isActive: false });
  check(r.status === 200 && r.json.data.user.isActive === false, 'a customer is deactivated');
  r = await call('GET', '/auth/me', { cookie: c2.cookie });
  check(r.status === 401, 'their existing session stops working immediately');
  r = await call('POST', '/auth/login', { body: { email: c2.email, password: PW } });
  check(r.status === 403 && errCode(r) === 'ACCOUNT_DISABLED', 'they cannot log in (403 ACCOUNT_DISABLED)');
  r = await api('GET', `/admin/users?search=${stamp}&isActive=false`);
  check(eq(r.json?.data?.map((u) => u.id), [c2.id]), 'the isActive filter finds them');
  r = await api('PATCH', `/admin/users/${c2.id}`, { isActive: true });
  r = await call('POST', '/auth/login', { body: { email: c2.email, password: PW } });
  check(r.status === 200, 'after reactivation they can log in again');

  const before = await prisma.user.findUnique({ where: { id: c1.id } });
  r = await api('PATCH', `/admin/users/${c1.id}`, { role: 'CUSTOMER', email: 'hacked@example.com', passwordHash: 'x', fullName: 'Hacked', id: 1 });
  const after = await prisma.user.findUnique({ where: { id: c1.id } });
  check(r.status === 200 && after.email === before.email && after.passwordHash === before.passwordHash && after.fullName === before.fullName && after.id === before.id, 'email, password hash, name and id cannot be changed through this endpoint (ignored)');
  for (const [label, body, field] of [['an unknown role', { role: 'SUPERUSER' }, 'role'], ['isActive as text', { isActive: 'no' }, 'isActive']]) {
    r = await api('PATCH', `/admin/users/${c1.id}`, body);
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === field, `${label} -> 400 (${field})`);
  }
  r = await api('PATCH', `/admin/users/${c1.id}`, {});
  check(r.status === 400 && field0(r) === 'body', 'an empty body -> 400');
  r = await api('PATCH', `/admin/users/${GHOST}`, { isActive: true });
  check(r.status === 404 && errCode(r) === 'USER_NOT_FOUND', 'an unknown user -> 404');

  section('4. Admins cannot lock themselves out');
  r = await api('PATCH', `/admin/users/${adminA.id}`, { role: 'CUSTOMER' });
  check(r.status === 409 && errCode(r) === 'CANNOT_MODIFY_SELF', 'self-demotion -> 409 CANNOT_MODIFY_SELF');
  r = await api('PATCH', `/admin/users/${adminA.id}`, { isActive: false });
  check(r.status === 409 && errCode(r) === 'CANNOT_MODIFY_SELF', 'self-deactivation -> 409 CANNOT_MODIFY_SELF');
  r = await api('PATCH', `/admin/users/${adminA.id}`, { role: 'ADMIN', isActive: true });
  check(r.status === 200, 'a change that changes nothing (admin stays admin) is accepted');
  const a = await prisma.user.findUnique({ where: { id: adminA.id } });
  r = await call('GET', '/admin/ping', { cookie: adminA.cookie });
  check(a.role === 'ADMIN' && a.isActive && r.status === 200, 'admin A is still an active admin');

  section('5. One admin may demote or deactivate another admin');
  r = await api('PATCH', `/admin/users/${adminB.id}`, { role: 'CUSTOMER' });
  check(r.status === 200 && r.json.data.user.role === 'CUSTOMER', 'A demotes B (other active admins remain)');
  r = await call('GET', '/admin/ping', { cookie: adminB.cookie });
  check(r.status === 403, 'B has lost admin access immediately');
  await api('PATCH', `/admin/users/${adminB.id}`, { role: 'ADMIN' });
  r = await api('PATCH', `/admin/users/${adminB.id}`, { isActive: false });
  check(r.status === 200 && r.json.data.user.isActive === false, 'A deactivates B');
  r = await call('GET', '/auth/me', { cookie: adminB.cookie });
  check(r.status === 401, 'B\'s session stops working');

  section('6. The LAST active admin cannot be removed (inside a transaction that is rolled back)');
  const rejects = async (work) => {
    try {
      await work();
      return null;
    } catch (error) {
      return error;
    }
  };
  let e1; let e2; let allowed = false; let finalRole;
  try {
    await prisma.$transaction(async (tx) => {
      // Inside THIS transaction only: every admin except A is deactivated, so A is the last active admin
      await tx.user.updateMany({ where: { role: 'ADMIN', id: { not: adminA.id } }, data: { isActive: false } });
      e1 = await rejects(() => applyUserUpdate(tx, adminB.id, adminA.id, { role: 'CUSTOMER' }));
      e2 = await rejects(() => applyUserUpdate(tx, adminB.id, adminA.id, { isActive: false }));
      // With a second active admin the same demotion is allowed
      await tx.user.update({ where: { id: adminB.id }, data: { role: 'ADMIN', isActive: true } });
      allowed = (await rejects(() => applyUserUpdate(tx, adminB.id, adminA.id, { role: 'CUSTOMER' }))) === null;
      finalRole = (await tx.user.findUnique({ where: { id: adminA.id } })).role;
      throw ROLLBACK; // nothing is ever saved
    }, { timeout: 20000 });
  } catch (error) {
    if (error !== ROLLBACK) throw error;
  }
  check(e1?.code === 'LAST_ADMIN' && e1.statusCode === 409, 'demoting the last active admin -> LAST_ADMIN (409)');
  check(e2?.code === 'LAST_ADMIN' && e2.statusCode === 409, 'deactivating the last active admin -> LAST_ADMIN (409)');
  check(allowed && finalRole === 'CUSTOMER', 'with another active admin present, the same demotion succeeds');
  const aNow = await prisma.user.findUnique({ where: { id: adminA.id } });
  check(aNow.role === 'ADMIN' && aNow.isActive, 'the rollback left admin A untouched');

  section('7. Seed users untouched');
  check(JSON.stringify(await seedUsers()) === seedBefore, 'every seed user has exactly the same id, email, role and active status as before');
  check((await prisma.user.findUnique({ where: { email: 'admin@example.com' } }))?.isActive === true, 'the demo admin is still active');
}

kit.run(main, cleanup);