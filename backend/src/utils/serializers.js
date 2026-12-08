// The only user fields that may ever leave the server. passwordHash is never included.
export const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  defaultAddress: true,
  role: true,
  isActive: true,
  createdAt: true,
};

export function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    defaultAddress: user.defaultAddress,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}