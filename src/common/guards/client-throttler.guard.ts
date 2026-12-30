import { Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";

/**
 * Counts requests per visitor. On Render every request arrives from Render's own proxy, so `req.ip` is
 * the same for everyone. Cloudflare, in front of Render, sets this header and visitors cannot fake it.
 * Anywhere else they can, so it is ignored.
 */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Request) {
    const visitor = process.env.RENDER && req.get("cf-connecting-ip");
    return super.getTracker({ ip: visitor || req.ip });
  }
}
