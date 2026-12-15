import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError } from '../utils/dbErrors.js';

const TX = { maxWait: 5000, timeout: 10000 };
const ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];
const imageSelect = { id: true, productId: true, url: true, altText: true, color: true, sortOrder: true, isPrimary: true };

const productNotFound = () => ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND');
const imageNotFound = () => ApiError.notFound('Image not found.', 'IMAGE_NOT_FOUND');

async function lockProduct(tx, productId) {
  const { count } = await tx.product.updateMany({ where: { id: productId }, data: { updatedAt: new Date() } });
  if (count === 0) throw productNotFound();
}

async function assertColor(tx, productId, color) {
  if (color === null || color === undefined) return;
  const found = await tx.productVariant.findFirst({ where: { productId, colorName: color }, select: { id: true } });
  if (!found) {
    throw fieldError(400, 'VALIDATION_ERROR', `This product has no variant with the color "${color}".`, 'color');
  }
}

const listImages = (db, productId) => db.productImage.findMany({ where: { productId }, orderBy: ORDER, select: imageSelect });

async function respond(productId, imageId) {
  const [image, images] = await Promise.all([
    prisma.productImage.findUnique({ where: { id: imageId }, select: imageSelect }),
    listImages(prisma, productId),
  ]);
  return { image, images };
}

export async function createImage(productId, input) {
  const imageId = await prisma.$transaction(async (tx) => {
    await lockProduct(tx, productId);
    await assertColor(tx, productId, input.color);
    const agg = await tx.productImage.aggregate({ where: { productId }, _count: { _all: true }, _max: { sortOrder: true } });

    const makePrimary = agg._count._all === 0 || input.isPrimary === true;
    if (makePrimary) await tx.productImage.updateMany({ where: { productId, isPrimary: true }, data: { isPrimary: false } });

    const created = await tx.productImage.create({
      data: {
        productId,
        url: input.url,
        altText: input.altText ?? null,
        color: input.color ?? null,
        sortOrder: input.sortOrder ?? (agg._max.sortOrder ?? -1) + 1,
        isPrimary: makePrimary,
      },
      select: { id: true },
    });
    return created.id;
  }, TX);
  return respond(productId, imageId);
}

async function loadLocked(tx, imageId) {
  const found = await tx.productImage.findUnique({ where: { id: imageId }, select: { productId: true } });
  if (!found) throw imageNotFound();
  await lockProduct(tx, found.productId);
  const image = await tx.productImage.findUnique({ where: { id: imageId }, select: { id: true, productId: true, isPrimary: true } });
  if (!image) throw imageNotFound();
  return image;
}

export async function updateImage(imageId, input) {
  const productId = await prisma.$transaction(async (tx) => {
    const image = await loadLocked(tx, imageId);

    if (input.isPrimary === false && image.isPrimary) {
      throw fieldError(409, 'IMAGE_PRIMARY_REQUIRED', 'A product needs a primary image. Set another image as primary instead.', 'isPrimary');
    }
    await assertColor(tx, image.productId, input.color);

    const data = {};
    for (const key of ['url', 'altText', 'color', 'sortOrder']) if (input[key] !== undefined) data[key] = input[key];
    if (input.isPrimary === true && !image.isPrimary) {
      await tx.productImage.updateMany({ where: { productId: image.productId, isPrimary: true }, data: { isPrimary: false } });
      data.isPrimary = true;
    }
    await tx.productImage.update({ where: { id: imageId }, data });
    return image.productId;
  }, TX);
  return respond(productId, imageId);
}

export async function deleteImage(imageId) {
  const productId = await prisma.$transaction(async (tx) => {
    const image = await loadLocked(tx, imageId);
    await tx.productImage.delete({ where: { id: imageId } });

    if (image.isPrimary) {
      const next = await tx.productImage.findFirst({
        where: { productId: image.productId },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      if (next) await tx.productImage.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
    return image.productId;
  }, TX);
  return { images: await listImages(prisma, productId) };
}