export const contains = (value: string) => ({
  contains: value,
  mode: "insensitive" as const,
});
