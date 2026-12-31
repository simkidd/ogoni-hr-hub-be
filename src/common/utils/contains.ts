/** Finds the text anywhere, in any case. `%` and `_` mean themselves here, not "anything". */
export const contains = (value: string) => ({
  contains: value.replace(/[\\%_]/g, "\\$&"),
  mode: "insensitive" as const,
});
