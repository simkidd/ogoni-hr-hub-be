import { createHash, randomBytes } from "crypto";

/** A random secret to give to the user. Store only its hash. */
export const createToken = () => randomBytes(48).toString("base64url");

/** For random tokens only. Passwords use argon2. */
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
