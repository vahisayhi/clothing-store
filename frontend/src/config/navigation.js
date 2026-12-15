export const PRIMARY_LINKS = [
  { to: '/products', label: 'Shop' },
  { to: '/outfit-finder', label: 'Outfit Finder' },
];

export const CUSTOMER_LINKS = [
  { to: '/profile', label: 'Profile' },
  { to: '/orders', label: 'Orders' },
  { to: '/saved-outfits', label: 'Saved outfits' },
];

export const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/styles', label: 'Styles' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/notifications', label: 'Notifications' },
  { to: '/admin/reviews', label: 'Reviews' },
  { to: '/admin/users', label: 'Users' },
];

export const accountLinks = (user) =>
  user.role === 'ADMIN'
    ? [{ to: '/admin', label: 'Admin dashboard' }, { to: '/profile', label: 'Profile' }]
    : CUSTOMER_LINKS;