# Database

Source of truth: backend `prisma/schema.prisma`. UUID keys, createdAt/updatedAt where records change.

Models are singular PascalCase in code (`db.refreshToken`). Tables are plural snake_case, set with `@@map` (`refresh_tokens`). Give every new model an `@@map`. Column names are the same in both.

User ─< UserRole >─ Role ─< RolePermission >─ Permission
LGA ─< Community ─< User
User ─< RefreshToken, AuditLog

## Migrations

The initial migration SQL was written by hand to match the schema (the Prisma schema engine could not be downloaded at build time). It was applied to a local PostgreSQL 16 database and the API ran against it. Before your first new migration, run `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` against a database that has the initial migration applied; an empty result confirms no drift.
Then: `npm run db:migrate` in development, `npm run db:deploy` in production.

## Models by area

All 38 models exist in the database and have API code, except VerificationCode (waiting for an email or SMS provider) and Permission (access is checked by role).

- Accounts: User, Role, Permission, UserRole, RolePermission, RefreshToken, VerificationCode, StaffInvitation, AuditLog
- Places: Lga, Community, Centre, CentreOfficer
- Profiles: WorkerProfile, ProfessionalProfile, DiasporaProfile, MentorProfile, Skill, UserSkill
- Review: Document, Verification
- Summit: SummitRecord
- Work: Business, Employer, EmployerMember, Job, JobSkill, JobApplication
- Funding: FundingProgramme, FundingApplication, FundingStatusHistory
- Support: TrainingOpportunity, TrainingApplication, Scholarship, ScholarshipApplication, MentorshipRequest
- Contact: Enquiry
- Saved: SavedItem (a job or a profile)

## Rules

Checked by the database: a Verification has exactly one subject; a SavedItem is one job or one person, saved once; nobody reviews themselves; a job's maximum pay is not below its minimum; one application per person per job, training and scholarship.

Checked by the API: an officer cannot verify a person or business they registered; registration officers see only their own centre; `verificationStatus` changes together with its Verification row; `FundingApplication.status` changes together with a FundingStatusHistory row.

Money is in whole naira. A migration that creates a table must also enable row level security on it.
