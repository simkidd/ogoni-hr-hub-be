import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        connectionTimeoutMillis: 3000,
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
