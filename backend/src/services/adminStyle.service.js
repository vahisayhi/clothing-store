// Style management. A style is deleted only when no product is tagged with it and no saved
// outfit refers to it (the schema alone would silently drop those links).
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError, translateUniqueError } from '../utils/dbErrors.js';
import { slugify } from '../utils/slug.js';

const TX = { maxWait: 5000, timeout: 10000 };
const UNIQUE_RULES = [
  ['slug', 'SLUG_TAKEN', 'This slug is already used by another style.', 'slug'],
  ['name', 'NAME_TAKEN', 'A style with this name already exists.', 'name'],
];
const EDITABLE = ['name', 'slug', 'description'];
const notFound = () => ApiError.notFound('Style not found.', 'STYLE_NOT_FOUND');

const select = {
  id: true,
  name: true,
  slug: true,
  description: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { products: true, savedOutfits: true } },
};
const toAdmin = ({ _count, ...style }) => ({ ...style, productCount: _count.products, savedOutfitCount: _count.savedOutfits });

export async function listStyles() {
  const rows = await prisma.style.findMany({ select, orderBy: [{ name: 'asc' }, { id: 'asc' }] });
  return rows.map(toAdmin);
}

async function readStyle(id) {
  const row = await prisma.style.findUnique({ where: { id }, select });
  if (!row) throw notFound();
  return toAdmin(row);
}

export async function createStyle(input) {
  const slug = input.slug ?? slugify(input.name);
  if (!slug) throw fieldError(400, 'VALIDATION_ERROR', 'Name must contain at least one letter or number.', 'name');
  try {
    const created = await prisma.style.create({
      data: { name: input.name, slug, description: input.description ?? null },
      select: { id: true },
    });
    return readStyle(created.id);
  } catch (error) {
    throw translateUniqueError(error, UNIQUE_RULES);
  }
}

export async function updateStyle(id, input) {
  const data = {};
  for (const key of EDITABLE) if (input[key] !== undefined) data[key] = input[key];
  try {
    await prisma.style.update({ where: { id }, data, select: { id: true } });
  } catch (error) {
    if (error?.code === 'P2025') throw notFound();
    throw translateUniqueError(error, UNIQUE_RULES);
  }
  return readStyle(id);
}

export async function deleteStyle(id) {
  await prisma.$transaction(async (tx) => {
    const style = await tx.style.findUnique({ where: { id }, select: { id: true } });
    if (!style) throw notFound();
    const productCount = await tx.productStyle.count({ where: { styleId: id } });
    const savedOutfitCount = await tx.savedOutfit.count({ where: { styleId: id } });
    if (productCount > 0 || savedOutfitCount > 0) {
      throw fieldError(
        409,
        'STYLE_IN_USE',
        `This style is still used by ${productCount} product(s) and ${savedOutfitCount} saved outfit(s).`,
        'id',
        { productCount, savedOutfitCount },
      );
    }
    await tx.style.delete({ where: { id } });
  }, TX);
}