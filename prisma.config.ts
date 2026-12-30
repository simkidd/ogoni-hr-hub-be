import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations use the direct connection. The fallback lets `generate` and `validate` run without credentials.
  datasource: { url: process.env.DIRECT_URL ?? 'postgresql://unset:unset@localhost:5432/unset' },
});
