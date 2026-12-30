import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";

/**
 * Counts requests per visitor. The frontend passes browser requests on, and signs the visitor's address
 * so that nobody else can send a made-up one.
 * For direct requests: on Render every request arrives from Render's own proxy, so `req.ip` is
 * the same for everyone. Cloudflare, in front of Render, sets this header and visitors cannot fake it.
 * Anywhere else they can, so it is ignored.
 */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Request) {
    const visitor =
      signedVisitor(req) || (process.env.RENDER && req.get("cf-connecting-ip"));
    return super.getTracker({ ip: visitor || req.ip });
  }
}

function signedVisitor(req: Request) {
  const ip = req.get("x-visitor-ip");
  const secret = process.env.SESSION_COOKIE_SECRET;
  if (!ip || !secret) return undefined;
  const expected = createHmac("sha256", secret)
    .update(`visitor:${ip}`)
    .digest();
  const actual = Buffer.from(req.get("x-visitor-signature") ?? "", "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected)
    ? ip
    : undefined;
}
