-- Supabase can expose the public schema through its own API. With RLS on and no policies,
-- that API reads and writes nothing. The NestJS API is unaffected because it connects as the table owner.
-- Every migration that creates a table must also enable RLS on it.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Role" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Permission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserRole" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RolePermission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RefreshToken" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Lga" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Community" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;

-- Prisma's own table. It does not exist in the shadow database used by `migrate dev`.
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
