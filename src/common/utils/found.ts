import { NotFoundException } from "@nestjs/common";

/** Returns the record, or answers 404. */
export function found<T>(record: T | null | undefined, name: string): T {
  if (record === null || record === undefined)
    throw new NotFoundException(`${name} not found.`);
  return record;
}
