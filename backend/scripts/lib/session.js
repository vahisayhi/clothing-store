import { prisma } from '../../src/prisma/client.js';

const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';

async function post(path, body) {
  const response = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  return { status: response.status, json, setCookie: response.headers.getSetCookie?.() ?? [] };
}

export async function registerVerified(email, password, fullName) {
  let r = await post('/auth/register', { email, password, fullName });
  if (r.status !== 201) throw new Error(`setup: could not register ${email} (HTTP ${r.status})`);
  await prisma.user.update({ where: { email: email.toLowerCase() }, data: { emailVerifiedAt: new Date() } });
  r = await post('/auth/login', { email, password });
  const header = r.setCookie.find((h) => h.startsWith('token='));
  if (!header) throw new Error(`setup: could not log in ${email} (HTTP ${r.status})`);
  return { cookie: header.split(';')[0], user: r.json.data.user };
}