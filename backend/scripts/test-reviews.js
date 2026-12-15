import { createKit, eq, errCode, field0, GHOST, prisma, sameKeys } from './lib/testkit.js';

const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-rev-';
const mail = (label) => `test.rev.${label}.${stamp}@example.com`;
const OWN_KEYS = ['id', 'rating', 'comment', 'isVisible', 'createdAt', 'updatedAt'];
const PUBLIC_KEYS = ['id', 'rating', 'comment', 'createdAt', 'updatedAt', 'displayName', 'isVerified'];
const ADMIN_KEYS = ['id', 'rating', 'comment', 'isVisible', 'createdAt', 'updatedAt', 'product', 'customer'];

async function cleanup() {
    await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.rev.' } } } });
    await prisma.product.deleteMany({ where: { slug: { startsWith: P } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'test.rev.' } } });
}

async function main() {
    const admin = await kit.makeAdmin(mail('admin'), 'Rev Admin');
    const u = {};
    for (const label of ['c1', 'c2', 'c3', 'c4', 'c5']) u[label] = await kit.makeCustomer(mail(label), `Rev Customer ${label}`);
    const as = (who, method, path, body) => call(method, path, { body, cookie: who.cookie });

    const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
    const makeProduct = (key) =>
        prisma.product.create({
            data: {
                name: `ZZ Rev ${key} ${stamp}`,
                slug: `${P}${key}-${stamp}`,
                basePrice: 100000,
                categoryId: category.id,
                variants: { create: [{ sku: `ZZREV-${stamp}-${key}`, size: 'M', colorName: 'Black', stockQuantity: 5 }] },
            },
            include: { variants: true },
        });
    const A = await makeProduct('a');
    const B = await makeProduct('b');
    let seq = 0;
    const makeOrder = (user, status, product) =>
        prisma.order.create({
            data: {
                orderNumber: `ZZ-REV-${stamp}-${++seq}`,
                userId: user.id,
                status,
                receiverName: 'R',
                receiverPhone: '0912345678',
                shippingAddress: '12 Test Street',
                subtotal: 100000,
                shippingFee: 30000,
                totalAmount: 130000,
                items: {
                    create: [{ productId: product.id, variantId: product.variants[0].id, productName: product.name, sku: product.variants[0].sku, size: 'M', colorName: 'Black', unitPrice: 100000, quantity: 1 }],
                },
            },
        });
    await makeOrder(u.c1, 'DELIVERED', A);
    await makeOrder(u.c2, 'PENDING', A);
    await makeOrder(u.c3, 'SHIPPING', A);
    await makeOrder(u.c5, 'DELIVERED', B);

    const url = `/products/${A.slug}/reviews`;
    const body = (rating, comment = 'Good product') => ({ rating, comment });

    section('1. Eligibility');
    let r = await call('POST', url, { body: body(5) });
    check(r.status === 401, 'a guest cannot create a review (401)');
    r = await as(admin, 'POST', url, body(5));
    check(r.status === 403, 'an admin cannot create a review (403)');
    for (const [label, who] of [['no purchase', u.c4], ['a PENDING order', u.c2], ['a SHIPPING order', u.c3], ['a delivered order of ANOTHER product', u.c5]]) {
        r = await as(who, 'POST', url, body(5));
        check(r.status === 403 && errCode(r) === 'REVIEW_NOT_ELIGIBLE', `${label}: cannot review (403 REVIEW_NOT_ELIGIBLE)`);
    }
    check((await prisma.review.count({ where: { productId: A.id } })) === 0, 'no review was stored by the refused attempts');
    r = await as(u.c4, 'GET', `${url}/mine`);
    check(r.json?.data?.review === null && r.json.data.eligibility.canReview === false && r.json.data.eligibility.reason === 'NOT_PURCHASED', 'mine: NOT_PURCHASED for a customer without an order');
    r = await as(u.c2, 'GET', `${url}/mine`);
    check(r.json?.data?.eligibility?.reason === 'AWAITING_DELIVERY', 'mine: AWAITING_DELIVERY for an undelivered order');
    r = await as(u.c1, 'GET', `${url}/mine`);
    check(r.json?.data?.eligibility?.canReview === true && r.json.data.review === null, 'mine: canReview for a delivered order');
    r = await call('GET', `${url}/mine`);
    check(r.status === 401, 'mine requires login');
    r = await as(u.c1, 'POST', '/products/no-such-product/reviews', body(5));
    check(r.status === 404 && errCode(r) === 'PRODUCT_NOT_FOUND', 'an unknown product -> 404');

    section('2. Create, validation, duplicates');
    for (const [label, payload, field] of [
        ['rating 0', body(0), 'rating'], ['rating 6', body(6), 'rating'], ['rating 3.5', body(3.5), 'rating'],
        ['rating "abc"', body('abc'), 'rating'], ['missing rating', { comment: 'x' }, 'rating'],
        ['an empty comment', body(5, ''), 'comment'], ['a whitespace comment', body(5, '   '), 'comment'],
        ['a 1001-character comment', body(5, 'x'.repeat(1001)), 'comment'], ['missing comment', { rating: 5 }, 'comment'],
    ]) {
        r = await as(u.c1, 'POST', url, payload);
        check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === field, `${label} -> 400 (${field})`);
    }
    r = await as(u.c1, 'POST', url, { ...body(5, '  Great tee  '), userId: u.c2.id, isVisible: false, productId: B.id });
    const first = r.json?.data?.review;
    check(r.status === 201 && sameKeys(first, OWN_KEYS) && first.comment === 'Great tee' && first.isVisible === true, 'a valid review is created: comment trimmed, extra fields ignored');
    const row = await prisma.review.findUnique({ where: { id: first.id } });
    check(row.userId === u.c1.id && row.productId === A.id, 'the review belongs to the logged-in customer and the URL product');
    r = await as(u.c1, 'POST', url, body(1));
    check(r.status === 409 && errCode(r) === 'REVIEW_EXISTS' && (await prisma.review.count({ where: { userId: u.c1.id, productId: A.id } })) === 1, 'a second review of the same product is refused (409)');
    let dup = null;
    try {
        await prisma.review.create({ data: { userId: u.c1.id, productId: A.id, rating: 3, comment: 'dup' } });
    } catch (error) {
        dup = error;
    }
    check(dup?.code === 'P2002', 'the database itself rejects a duplicate (unique constraint)');
    let bad = null;
    try {
        await prisma.review.create({ data: { userId: u.c5.id, productId: A.id, rating: 9, comment: 'bad' } });
    } catch (error) {
        bad = error;
    }
    check(bad !== null, 'the database CHECK rejects a rating of 9');
    r = await as(u.c1, 'GET', `${url}/mine`);
    check(r.json?.data?.review?.id === first.id && r.json.data.eligibility.reason === 'ALREADY_REVIEWED', 'mine returns the existing review');

    section('3. Edit');
    r = await as(u.c1, 'PATCH', `/reviews/${first.id}`, { rating: 4 });
    check(r.status === 200 && r.json.data.review.rating === 4 && r.json.data.review.comment === 'Great tee', 'the owner edits the rating only');
    r = await as(u.c1, 'PATCH', `/reviews/${first.id}`, { comment: 'Changed' });
    check(r.json?.data?.review?.comment === 'Changed' && r.json.data.review.rating === 4, 'the owner edits the comment only');
    r = await as(u.c5, 'PATCH', `/reviews/${first.id}`, { rating: 1 });
    check(r.status === 404 && errCode(r) === 'REVIEW_NOT_FOUND' && (await prisma.review.findUnique({ where: { id: first.id } })).rating === 4, "another customer cannot edit it (404, unchanged)");
    r = await as(u.c1, 'PATCH', `/reviews/${first.id}`, {});
    check(r.status === 400, 'an empty edit body -> 400');
    r = await as(u.c1, 'PATCH', `/reviews/${first.id}`, { rating: 7 });
    check(r.status === 400 && field0(r) === 'rating', 'an invalid edited rating -> 400');
    r = await call('PATCH', `/reviews/${first.id}`, { body: { rating: 1 } });
    check(r.status === 401, 'a guest cannot edit (401)');

    section('4. Public list and rating statistics');
    await prisma.order.updateMany({ where: { userId: { in: [u.c2.id, u.c3.id] } }, data: { status: 'DELIVERED' } });
    r = await as(u.c2, 'POST', url, body(2, 'Average'));
    const second = r.json?.data?.review;
    r = await as(u.c3, 'POST', url, body(3, 'Okay'));
    const third = r.json?.data?.review;
    check(Boolean(second && third), 'two more customers review after their orders are delivered');
    r = await call('GET', `${url}/summary`);
    check(r.status === 200 && r.json.data.summary.average === 3 && r.json.data.summary.total === 3 && eq(r.json.data.summary.distribution, { 1: 0, 2: 1, 3: 1, 4: 1, 5: 0 }), 'summary: average 3, total 3, distribution 2:1 3:1 4:1');
    r = await call('GET', url);
    check(r.status === 200 && eq(r.json.data.map((x) => x.id), [third.id, second.id, first.id]) && r.json.data.every((x) => sameKeys(x, PUBLIC_KEYS)), 'newest first, with exactly the public fields');
    check(!/userId|email|passwordHash/.test(r.text) && r.json.data.every((x) => x.isVerified === true), 'no private data; delivered buyers are verified');
    check(r.json.data.find((x) => x.id === first.id).displayName === 'c1 R.', 'the display name is shortened ("c1 R.")');
    r = await call('GET', `${url}?sort=highest`);
    check(eq(r.json.data.map((x) => x.id), [first.id, third.id, second.id]), 'sorted by highest rating');
    r = await call('GET', `${url}?limit=2&page=2`);
    check(r.json.data.length === 1 && r.json.meta.totalItems === 3 && r.json.meta.totalPages === 2, 'pagination: page 2 of 2');
    for (const qs of ['page=0', 'limit=51', 'sort=bogus']) {
        r = await call('GET', `${url}?${qs}`);
        check(r.status === 400, `?${qs} -> 400`);
    }
    await prisma.review.create({ data: { userId: u.c4.id, productId: A.id, rating: 1, comment: 'No purchase record' } });
    r = await call('GET', `${url}?sort=newest`);
    check(r.json.data[0].isVerified === false, 'a review without a delivered order is NOT marked verified (computed live)');
    await prisma.review.deleteMany({ where: { userId: u.c4.id } });

    section('5. Admin moderation');
    await kit.checkGuards(
        [['GET', '/admin/reviews'], ['PATCH', `/admin/reviews/${GHOST}/visibility`, { isVisible: false }], ['DELETE', `/admin/reviews/${GHOST}`]],
        u.c1.cookie,
    );
    r = await as(admin, 'GET', `/admin/reviews?search=${stamp}&limit=50`);
    check(r.status === 200 && r.json.data.length === 3 && r.json.data.every((x) => sameKeys(x, ADMIN_KEYS)) && !/email|passwordHash|userId/.test(r.text), 'admin list: 3 reviews with product and display name, no private data');
    r = await as(admin, 'PATCH', `/admin/reviews/${second.id}/visibility`, { isVisible: false });
    check(r.status === 200 && r.json.data.review.isVisible === false, 'admin hides a review');
    r = await call('GET', url);
    check(eq(r.json.data.map((x) => x.id), [third.id, first.id]), 'a hidden review is not in the public list');
    r = await call('GET', `${url}/summary`);
    check(r.json.data.summary.total === 2 && r.json.data.summary.average === 3.5 && r.json.data.summary.distribution[2] === 0, 'a hidden review leaves the statistics (total 2, average 3.5)');
    r = await as(u.c2, 'GET', `${url}/mine`);
    check(r.json?.data?.review?.isVisible === false, 'the author still sees their hidden review, flagged');
    r = await as(admin, 'GET', `/admin/reviews?search=${stamp}&visibility=hidden`);
    check(eq(r.json.data.map((x) => x.id), [second.id]), 'the hidden filter works');
    r = await as(admin, 'GET', `/admin/reviews?search=${encodeURIComponent(A.name)}&rating=3`);
    check(r.status === 200 && r.json.data.length === 1 && r.json.data[0].rating === 3 && r.json.data[0].product.id === A.id, 'the rating filter and product search work');
    r = await as(admin, 'GET', `/admin/reviews?search=${encodeURIComponent(A.name)}&rating=5`);
    check(r.status === 200 && r.json.data.length === 0, 'a rating with no matching review returns an empty list');
    r = await as(admin, 'PATCH', `/admin/reviews/${second.id}/visibility`, { isVisible: true });
    r = await call('GET', `${url}/summary`);
    check(r.json.data.summary.total === 3 && r.json.data.summary.average === 3, 'restoring brings the statistics back');
    r = await as(admin, 'PATCH', `/admin/reviews/${GHOST}/visibility`, { isVisible: true });
    check(r.status === 404 && errCode(r) === 'REVIEW_NOT_FOUND', 'an unknown review -> 404');
    r = await as(admin, 'PATCH', `/admin/reviews/${second.id}/visibility`, { isVisible: 'yes' });
    check(r.status === 400, 'a non-boolean isVisible -> 400');

    section('6. Delete');
    r = await as(u.c5, 'DELETE', `/reviews/${third.id}`);
    check(r.status === 404 && (await prisma.review.findUnique({ where: { id: third.id } })) !== null, "another customer cannot delete it (404, still there)");
    r = await as(u.c3, 'DELETE', `/reviews/${third.id}`);
    check(r.status === 200 && (await prisma.review.findUnique({ where: { id: third.id } })) === null, 'the owner deletes their review');
    r = await call('GET', `${url}/summary`);
    check(r.json.data.summary.total === 2 && r.json.data.summary.average === 3 && r.json.data.summary.distribution[3] === 0, 'statistics update after a delete');
    r = await as(u.c3, 'POST', url, body(5, 'Second try'));
    check(r.status === 201, 'after deleting, the customer can review again');
    r = await as(admin, 'DELETE', `/admin/reviews/${second.id}`);
    check(r.status === 200 && (await prisma.review.findUnique({ where: { id: second.id } })) === null, 'admin deletes a review');
    r = await as(admin, 'DELETE', `/admin/reviews/${second.id}`);
    check(r.status === 404, 'deleting it again -> 404');
    r = await call('GET', `/products/${B.slug}/reviews/summary`);
    check(r.json.data.summary.total === 0 && r.json.data.summary.average === 0, 'a product without reviews has an empty summary');
}

kit.run(main, cleanup);