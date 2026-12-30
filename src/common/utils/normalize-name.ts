/** Trims a name and collapses repeated spaces. */
export const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ");
