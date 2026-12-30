import { applyDecorators } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Public } from "./public.decorator";

/** For public lists and pages. The website's server loads these for every visitor from one address, so the limit is higher. */
export const PublicRead = () =>
  applyDecorators(
    Public(),
    Throttle({ default: { limit: 1200, ttl: 60_000 } }),
  );
