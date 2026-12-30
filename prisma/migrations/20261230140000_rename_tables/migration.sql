-- Gives every table a plural snake_case name, to match @@map in schema.prisma.
-- These are renames only: rows, foreign keys and row level security all stay in place.

ALTER TABLE "User" RENAME TO "users";
ALTER TABLE "Role" RENAME TO "roles";
ALTER TABLE "Permission" RENAME TO "permissions";
ALTER TABLE "UserRole" RENAME TO "user_roles";
ALTER TABLE "RolePermission" RENAME TO "role_permissions";
ALTER TABLE "RefreshToken" RENAME TO "refresh_tokens";
ALTER TABLE "Lga" RENAME TO "lgas";
ALTER TABLE "Community" RENAME TO "communities";
ALTER TABLE "AuditLog" RENAME TO "audit_logs";

-- Keys, foreign keys and indexes, renamed to the names Prisma expects.
ALTER TABLE "users" RENAME CONSTRAINT "User_pkey" TO "users_pkey";
ALTER TABLE "users" RENAME CONSTRAINT "User_communityId_fkey" TO "users_communityId_fkey";
ALTER INDEX "User_email_key" RENAME TO "users_email_key";
ALTER INDEX "User_phone_key" RENAME TO "users_phone_key";
ALTER INDEX "User_communityId_idx" RENAME TO "users_communityId_idx";
ALTER TABLE "roles" RENAME CONSTRAINT "Role_pkey" TO "roles_pkey";
ALTER INDEX "Role_name_key" RENAME TO "roles_name_key";
ALTER TABLE "permissions" RENAME CONSTRAINT "Permission_pkey" TO "permissions_pkey";
ALTER INDEX "Permission_key_key" RENAME TO "permissions_key_key";
ALTER TABLE "user_roles" RENAME CONSTRAINT "UserRole_pkey" TO "user_roles_pkey";
ALTER TABLE "user_roles" RENAME CONSTRAINT "UserRole_userId_fkey" TO "user_roles_userId_fkey";
ALTER TABLE "user_roles" RENAME CONSTRAINT "UserRole_roleId_fkey" TO "user_roles_roleId_fkey";
ALTER INDEX "UserRole_roleId_idx" RENAME TO "user_roles_roleId_idx";
ALTER TABLE "role_permissions" RENAME CONSTRAINT "RolePermission_pkey" TO "role_permissions_pkey";
ALTER TABLE "role_permissions" RENAME CONSTRAINT "RolePermission_roleId_fkey" TO "role_permissions_roleId_fkey";
ALTER TABLE "role_permissions" RENAME CONSTRAINT "RolePermission_permissionId_fkey" TO "role_permissions_permissionId_fkey";
ALTER TABLE "refresh_tokens" RENAME CONSTRAINT "RefreshToken_pkey" TO "refresh_tokens_pkey";
ALTER TABLE "refresh_tokens" RENAME CONSTRAINT "RefreshToken_userId_fkey" TO "refresh_tokens_userId_fkey";
ALTER INDEX "RefreshToken_tokenHash_key" RENAME TO "refresh_tokens_tokenHash_key";
ALTER INDEX "RefreshToken_userId_idx" RENAME TO "refresh_tokens_userId_idx";
ALTER TABLE "lgas" RENAME CONSTRAINT "Lga_pkey" TO "lgas_pkey";
ALTER INDEX "Lga_name_key" RENAME TO "lgas_name_key";
ALTER TABLE "communities" RENAME CONSTRAINT "Community_pkey" TO "communities_pkey";
ALTER TABLE "communities" RENAME CONSTRAINT "Community_lgaId_fkey" TO "communities_lgaId_fkey";
ALTER INDEX "Community_lgaId_name_key" RENAME TO "communities_lgaId_name_key";
ALTER TABLE "audit_logs" RENAME CONSTRAINT "AuditLog_pkey" TO "audit_logs_pkey";
ALTER TABLE "audit_logs" RENAME CONSTRAINT "AuditLog_actorId_fkey" TO "audit_logs_actorId_fkey";
ALTER INDEX "AuditLog_actorId_idx" RENAME TO "audit_logs_actorId_idx";
ALTER INDEX "AuditLog_entity_entityId_idx" RENAME TO "audit_logs_entity_entityId_idx";
ALTER INDEX "AuditLog_createdAt_idx" RENAME TO "audit_logs_createdAt_idx";
