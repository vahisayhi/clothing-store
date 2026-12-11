import { createKit, eq, errCode, field0, GHOST, prisma, sameKeys } from './lib/testkit.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-imgc-';
const mail = (label) => `test.imgc.${label}.${stamp}@example.com`;
const IMAGE_KEYS = ['id', 'productId', 'url', 'altText', 'color', 'sortOrder', 'isPrimary'];

async function cleanup() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.imgc.' } } });
}

async function main() {
  const admin = await kit.makeAdmin(mail('admin'), 'Imgc Admin');
  const cust = await kit.makeCustomer(mail('cust'), 'Imgc Customer');
  const api = (method, path, body) => call(method, path, { body, cookie: admin.cookie });
  const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });

  const makeProduct = (key, colors) =>
    prisma.product.create({
      data: {
        name: `ZZ Imgc ${key} ${stamp}`,
        slug: `${P}${key}-${stamp}`,
        basePrice: 100000,
        categoryId: category.id,
        variants: {
          create: colors.flatMap((color, i) =>
            ['S', 'M'].map((size) => ({ sku: `ZZIMGC-${stamp}-${key}-${i}-${size}`, size, colorName: color, stockQuantity: 5 })),
          ),
        },
      },
    });

  const product = await makeProduct('main', ['White', 'Black', 'Grey']);
  const other = await makeProduct('other', ['Red']);
  const count = (id) => prisma.productImage.count({ where: { productId: id } });
  const primaries = (id) => prisma.productImage.count({ where: { productId: id, isPrimary: true } });
  const add = (body, id = product.id) => api('POST', `/admin/products/${id}/images`, body);
  const publicProduct = async () => (await call('GET', `/products/${product.slug}`)).json?.data?.product;

  section('1. Authorization (non-existent ids)');
  await kit.checkGuards(
    [['POST', `/admin/products/${GHOST}/images`, { url: '/a.png', color: 'White' }], ['PATCH', `/admin/images/${GHOST}`, { color: null }]],
    cust.cookie,
  );

  section('2. Create images with and without a color');
  let r = await add({ url: '/placeholders/zz-w1.svg', altText: 'White front', color: 'White' });
  const w1 = r.json?.data?.image;
  check(r.status === 201 && sameKeys(w1, IMAGE_KEYS) && w1.color === 'White' && w1.isPrimary === true, 'a White image is created (201), has exactly the documented fields, and the first image is primary');
  r = await add({ url: '/placeholders/zz-w2.svg', color: 'White' });
  const w2 = r.json?.data?.image;
  check(r.status === 201 && w2.color === 'White' && w2.isPrimary === false, 'a second White image is created and is not primary');
  r = await add({ url: '/placeholders/zz-b1.svg', color: 'Black' });
  const b1 = r.json?.data?.image;
  check(r.status === 201 && b1.color === 'Black', 'a Black image is created');
  r = await add({ url: '/placeholders/zz-s1.svg', color: null });
  const s1 = r.json?.data?.image;
  check(r.status === 201 && s1.color === null, 'an explicit null color creates a shared image');
  r = await add({ url: '/placeholders/zz-tmp.svg', color: '' });
  const tmp = r.json?.data?.image;
  check(r.status === 201 && tmp.color === null, 'an empty color string is stored as shared (null)');
  r = await api('DELETE', `/admin/images/${tmp.id}`);
  check(r.status === 200, '(temporary image removed)');
  r = await add({ url: '/placeholders/zz-nocolor.svg' });
  const noColor = r.json?.data?.image;
  check(r.status === 201 && noColor.color === null, 'omitting color also creates a shared image');
  r = await api('DELETE', `/admin/images/${noColor.id}`);
  check(r.status === 200, '(temporary image removed)');
  check((await primaries(product.id)) === 1, 'exactly one primary image exists');

  section('3. Invalid colors are rejected');
  const before = await count(product.id);
  const invalid = [
    ['a color that no variant has', { url: '/a.png', color: 'Purple' }],
    ['the right color with the wrong letter case', { url: '/a.png', color: 'white' }],
    ['a color that only another product has', { url: '/a.png', color: 'Red' }],
    ['a color longer than 40 characters', { url: '/a.png', color: 'x'.repeat(41) }],
    ['a color that is not text', { url: '/a.png', color: 123 }],
  ];
  for (const [label, body] of invalid) {
    r = await add(body);
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === 'color', `${label} -> 400 VALIDATION_ERROR (color)`);
  }
  check((await count(product.id)) === before, 'rejected requests created nothing');
  r = await add({ url: '/a.png', color: 'White' }, other.id);
  check(r.status === 400 && field0(r) === 'color', "a color is validated against THAT product's variants (White is not a color of the other product)");
  r = await add({ url: '/placeholders/zz-r1.svg', color: 'Red' }, other.id);
  const redImage = r.json?.data?.image;
  check(r.status === 201 && redImage.color === 'Red', 'the other product accepts its own color');

  section('4. Responses include the color');
  let detail = await publicProduct();
  check(detail?.images?.length === 4 && detail.images.every((i) => 'color' in i), 'the PUBLIC product detail returns a color on every image');
  check(eq(detail.images.map((i) => i.color), ['White', 'White', 'Black', null]), 'in the existing order (primary first, then sort order)');
  check(eq([...new Set(detail.variants.map((v) => v.colorName))].sort(), ['Black', 'Grey', 'White']) && eq(detail.colors.map((c) => c.name).sort(), ['Black', 'Grey', 'White']), 'variant colors in the public response are unchanged');
  check(detail.variants.every((v) => v.stockQuantity === 5 && v.price === 100000), 'variant stock and price are unchanged');
  r = await api('GET', `/admin/products/${product.id}`);
  check(r.status === 200 && r.json.data.product.images.length === 4 && r.json.data.product.images.every((i) => 'color' in i), 'the ADMIN product detail returns a color on every image');
  check((await prisma.productImage.findUnique({ where: { id: w1.id } })).color === 'White', 'the database stores the color');

  section('5. Update the color');
  r = await api('PATCH', `/admin/images/${b1.id}`, { color: 'Grey' });
  check(r.status === 200 && r.json.data.image.color === 'Grey' && r.json.data.image.url === b1.url && r.json.data.image.sortOrder === b1.sortOrder && r.json.data.image.isPrimary === false, 'changing only the color leaves url, order and primary untouched');
  r = await api('PATCH', `/admin/images/${b1.id}`, { color: 'Black', altText: 'Black front' });
  check(r.status === 200 && r.json.data.image.color === 'Black' && r.json.data.image.altText === 'Black front', 'color and alt text change together');
  r = await api('PATCH', `/admin/images/${s1.id}`, { color: 'White' });
  check(r.json?.data?.image?.color === 'White', 'a shared image can be assigned a color');
  r = await api('PATCH', `/admin/images/${s1.id}`, { color: null });
  check(r.status === 200 && r.json.data.image.color === null, '{ color: null } alone is a valid change back to shared');
  r = await api('PATCH', `/admin/images/${s1.id}`, { color: 'Grey' });
  r = await api('PATCH', `/admin/images/${s1.id}`, { color: '' });
  check(r.status === 200 && r.json.data.image.color === null, 'an empty string also resets it to shared');
  r = await api('PATCH', `/admin/images/${b1.id}`, { color: 'Purple' });
  check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === 'color', 'an unknown color is rejected on update');
  check((await prisma.productImage.findUnique({ where: { id: b1.id } })).color === 'Black', '...and the stored color is unchanged');
  r = await api('PATCH', `/admin/images/${redImage.id}`, { color: 'White' });
  check(r.status === 400 && field0(r) === 'color', 'a color from another product is rejected on update');
  r = await api('PATCH', `/admin/images/${b1.id}`, {});
  check(r.status === 400 && field0(r) === 'body', 'an empty body is still rejected');

  section('6. Primary image rules are preserved');
  r = await api('PATCH', `/admin/images/${w1.id}`, { color: 'Grey' });
  check(r.json?.data?.image?.isPrimary === true && (await primaries(product.id)) === 1, 'changing the color of the primary image does not change primary status');
  await api('PATCH', `/admin/images/${w1.id}`, { color: 'White' });
  r = await api('PATCH', `/admin/images/${b1.id}`, { isPrimary: true });
  check(r.status === 200 && r.json.data.image.isPrimary === true && r.json.data.image.color === 'Black' && (await primaries(product.id)) === 1, 'a color-specific image can become primary (still exactly one)');
  detail = await publicProduct();
  check(detail.images[0].id === b1.id, 'the primary image is listed first');
  r = await api('PATCH', `/admin/images/${b1.id}`, { isPrimary: false });
  check(r.status === 409 && errCode(r) === 'IMAGE_PRIMARY_REQUIRED', 'the primary flag still cannot be unset');
  r = await api('DELETE', `/admin/images/${b1.id}`);
  check(r.status === 200 && r.json.data.images.find((i) => i.id === w1.id)?.isPrimary === true && (await primaries(product.id)) === 1, 'deleting the primary promotes the next image by sort order');
  r = await api('GET', `/admin/products/${product.id}`);
  check(r.json.data.product.images.every((i) => i.color === null || ['White', 'Black', 'Grey'].includes(i.color)), 'remaining images keep valid colors');
}

kit.run(main, cleanup);