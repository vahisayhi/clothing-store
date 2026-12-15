// Public style list (Casual, Minimalist, ...). Only storefront fields are selected.
import { prisma } from '../prisma/client.js';

export async function listStyles() {
  const rows = await prisma.style.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      // Counts ACTIVE products tagged with this style
      _count: { select: { products: { where: { product: { isActive: true } } } } },
    },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });

  return rows.map(({ _count, ...style }) => ({ ...style, productCount: _count.products }));
}