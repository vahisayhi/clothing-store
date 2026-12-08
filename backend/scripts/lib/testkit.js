// Shared helpers for the admin test scripts (module 3.7).
import { prisma } from '../../src/prisma/client.js';

export { prisma };
export const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
export const PW = 'Test@12345';
export const GHOST = 2000000000; // an id that never exists

export const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const sameKeys = (object, keys) => eq(Object.keys(object ?? {}).sort(), [...keys].sort());
export const sameSet = (a, b) => eq([...a].sort(), [...b].sort());
export const errCode = (r) => r.json?.error?.code;
export const field0 = (r) => r.json?.error?.details?.[0]?.field;

export function createKit() {
  let failures = 0;

  const check = (condition, message) => {
    if (condition) {
      console.log(`  PASS  ${message}`);
    } else {
      failures++;
      console.log(`  FAIL  ${message}`);
    }
  };
  const section = (title) => console.log(`\n${title}`);

  async function call(method, path, { body, rawBody, cookie } = {}) {
    const hasBody = body !== undefined || rawBody !== undefined;
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(hasBody ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: response.status, json, text, setCookie: response.headers.getSetCookie?.() ?? [] };
  }

  const cookieFrom = (setCookie) => {
    const header = setCookie.find((h) => h.startsWith('token='));
    return header ? header.split(';')[0] : null;
  };

  async function makeCustomer(email, fullName) {
    const r = await call('POST', '/auth/register', { body: { email, password: PW, fullName } });
    const cookie = cookieFrom(r.setCookie);
    if (!cookie) throw new Error(`setup: could not register ${email} (HTTP ${r.status})`);
    return { id: r.json.data.user.id, email, cookie };
  }

  // A temporary admin: register, then promote directly in the database. The role is read from the
  // database on every request, so the existing cookie works as an admin session immediately.
  async function makeAdmin(email, fullName) {
    const user = await makeCustomer(email, fullName);
    await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
    return user;
  }

  // Every endpoint must answer guest -> 401 and customer -> 403
  async function checkGuards(endpoints, customerCookie) {
    for (const [method, path, body] of endpoints) {
      let r = await call(method, path, { body });
      check(r.status === 401, `guest: ${method} ${path} -> 401`);
      r = await call(method, path, { body, cookie: customerCookie });
      check(r.status === 403 && errCode(r) === 'FORBIDDEN', `customer: ${method} ${path} -> 403 FORBIDDEN`);
    }
  }

  async function run(main, cleanup) {
    console.log(`Testing ${BASE}\n`);
    try {
      await cleanup();
      await main();
      console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED. Copy this output and send it to me.`);
    } catch (error) {
      failures++;
      if (error?.cause?.code === 'ECONNREFUSED') {
        console.error(`\nCannot reach ${BASE}. Start the server first with: npm run dev`);
      } else {
        console.error('\nTest run crashed:', error);
      }
    } finally {
      await cleanup().catch((error) => console.error('Cleanup failed (re-run the test to retry):', error));
      await prisma.$disconnect();
      if (failures > 0) process.exitCode = 1;
    }
  }

  return { check, section, call, cookieFrom, makeCustomer, makeAdmin, checkGuards, run };
}