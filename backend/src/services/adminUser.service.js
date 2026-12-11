// Admin user management. Only role and isActive can be changed. The service protects the system
// from an admin lock-out: no self-demotion, no self-deactivation, and never zero active admins.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError } from '../utils/dbErrors.js';

const TX = { maxWait: 5000, timeout: 10000 };
const notFound = () => ApiError.notFound('User not found.', 'USER_NOT_FOUND');

// Explicit select: passwordHash can never appear in a response
const userSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  defaultAddress: true,
  role: true,
  isActive: true,
  emailVerifiedAt: true,
  createdAt: true,
  _count: { select: { orders: true, savedOutfits: true } },
};

const toAdminUser = ({ _count, ...user }) => ({ ...user, orderCount: _count.orders, savedOutfitCount: _count.savedOutfits });

export async function listUsers({ page, limit, search, role, isActive }) {
  const where = {};
  if (role) where.role = role;
  if (isActive !== undefined) where.isActive = isActive;
  if (search) {
    where.OR = [
      { email: { contains: search, mode: 'insensitive' } },
      { fullName: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }
  const [totalItems, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: userSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { items: rows.map(toAdminUser), meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export async function getUser(id) {
  const row = await prisma.user.findUnique({ where: { id }, select: userSelect });
  if (!row) throw notFound();
  return toAdminUser(row);
}

// The rules, written against any transaction client so they can also be tested inside a
// transaction that is rolled back (see scripts/test-admin-users.js).
export async function applyUserUpdate(tx, actingAdminId, targetId, input) {
  let target = await tx.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, isActive: true } });
  if (!target) throw notFound();

  // An active admin might leave the admin group: serialize ALL such changes first. FOR UPDATE locks the
  // active admin rows until this transaction ends (Prisma has no row-lock API, hence the raw query).
  // A concurrent request waits here and then sees the committed result.
  if (target.role === 'ADMIN' && target.isActive) {
    await tx.$queryRaw`SELECT id FROM "User" WHERE role = 'ADMIN' AND "isActive" = true FOR UPDATE`;
    target = await tx.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, isActive: true } });
    if (!target) throw notFound();
  }

  const newRole = input.role ?? target.role;
  const newActive = input.isActive ?? target.isActive;
  if (newRole === target.role && newActive === target.isActive) return; // nothing to change

  if (targetId === actingAdminId) {
    throw fieldError(409, 'CANNOT_MODIFY_SELF', 'You cannot demote or deactivate your own account.', 'id');
  }

  const leavesAdminGroup = target.role === 'ADMIN' && target.isActive && (newRole !== 'ADMIN' || !newActive);
  if (leavesAdminGroup) {
    const remaining = await tx.user.count({ where: { role: 'ADMIN', isActive: true, id: { not: targetId } } });
    if (remaining === 0) {
      throw fieldError(409, 'LAST_ADMIN', 'This is the last active admin account. Another active admin is required first.', 'id');
    }
  }

  const data = {};
  if (input.role !== undefined) data.role = input.role;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  await tx.user.update({ where: { id: targetId }, data });
}

export async function updateUser(actingAdminId, targetId, input) {
  await prisma.$transaction((tx) => applyUserUpdate(tx, actingAdminId, targetId, input), TX);
  return getUser(targetId);
}