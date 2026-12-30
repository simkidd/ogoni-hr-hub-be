/** Prisma `skip` and `take` for a 1-based page number. */
export const paginate = (page: number, limit: number) => ({
  skip: (page - 1) * limit,
  take: limit,
});
