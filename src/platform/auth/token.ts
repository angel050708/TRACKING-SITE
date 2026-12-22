import { createHash, randomBytes } from "node:crypto";

/** 256 random bits as base64url: the opaque value handed to the browser (sessions) or the mailbox (resets). */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 hex of a token; the only form that is ever stored. High-entropy input, so no salt or slow hash. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
