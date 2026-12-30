import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        // The database can be slow to reach, so wait a while and keep connections open for reuse.
        connectionTimeoutMillis: 8000,
        idleTimeoutMillis: 60_000,
        keepAlive: true,
      }),
    });
  }
  async status() {
    const start = Date.now();
    const connected = await this.$queryRaw`SELECT 1`.then(
      () => true,
      () => false,
    );
    return { connected, latencyMs: Date.now() - start };
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
