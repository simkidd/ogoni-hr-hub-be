/** Public pages show a first name and an initial, never the full name. */
export function publicName(fullName: string) {
  const [first, ...rest] = fullName.split(" ");
  const last = rest.at(-1);
  return last ? `${first} ${last[0]}.` : first;
}
