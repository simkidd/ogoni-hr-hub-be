/** The user fields the API may return. Never the password hash. */
export const safeUser = {
  id: true,
  email: true,
  phone: true,
  fullName: true,
  status: true,
  createdAt: true,
} as const;
