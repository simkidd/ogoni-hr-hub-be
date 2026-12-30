# ogoni-hr-hub-backend

NestJS 11, Prisma 7, Supabase PostgreSQL and Storage.

## Run

Needs Node 20.19+ and a Supabase project.

    cp .env.example .env     # fill in the values
    npm install              # also generates the Prisma client
    npm run db:deploy        # applies migrations
    npm run db:seed          # roles, LGAs and communities
    npm run db:seed:demo     # optional: invented people and data for development
    npm run dev              # http://localhost:4000/api/v1/health

While editing, run `npx tsc -p tsconfig.json --watch` in a second terminal; the server restarts on rebuild.
After changing `schema.prisma`, run `npm run generate` (`build` and `dev` also do this).
Production: `npm run build && npm start`.

## Demo data

`npm run db:seed:demo` adds 41 invented accounts, one or more for each role, with businesses, jobs, funding and more. Set `SEED_PASSWORD` in `.env` first: every demo account uses it. The command prints an email for each role. It is refused when `NODE_ENV` is `production`, and running it again adds nothing twice. Do not run it on a live database: one of the accounts is an administrator.

## Supabase connection

In the dashboard, open Connect. Put the transaction pooler string (port 6543) in `DATABASE_URL` and the direct or session pooler string (port 5432) in `DIRECT_URL`. Use the session pooler if your network has no IPv6. URL-encode special characters in the password. Create a private bucket named `private-documents`.

## Variables

See `.env.example`, where each is explained. Required to start: `DATABASE_URL`, `JWT_ACCESS_SECRET`.

## Structure

    src/modules/<feature>, for example auth, talent, jobs, funding
        <name>.module.ts, <name>.controller.ts, <name>.service.ts, dto/
    src/common/{decorators,guards,filters,interceptors,types,utils}
    src/config
    src/modules/prisma        PrismaService (database client) and PrismaModule
    prisma/                   schema.prisma and migrations

    docs

## Verified

Schema validation, type-check, build, and against local PostgreSQL 16: migration SQL, seed, health, register, login, me, role refusal (403), validation errors, refresh rotation and reuse rejection, Swagger, admin-only endpoints.

## Not verified

Supabase connection and Storage; `prisma migrate deploy` (engine download was blocked).
