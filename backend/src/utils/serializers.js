export const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  defaultAddress: true,
  role: true,
  isActive: true,
  emailVerifiedAt: true,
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
    emailVerifiedAt: user.emailVerifiedAt,
    createdAt: user.createdAt,
  };
}