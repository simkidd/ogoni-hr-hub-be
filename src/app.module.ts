import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ThrottlerModule } from "@nestjs/throttler";
import { AuditModule } from "./modules/audit/audit.module";
import { AuthModule } from "./modules/auth/auth.module";
import { AuthGuard } from "./common/guards/auth.guard";
import { ClientThrottlerGuard } from "./common/guards/client-throttler.guard";
import { ErrorFilter } from "./common/filters/error.filter";
import { EnvelopeInterceptor } from "./common/interceptors/envelope.interceptor";
import { validateEnv } from "./config/env";
import { PrismaModule } from "./modules/prisma/prisma.module";
import { HealthModule } from "./modules/health/health.module";
import { RolesModule } from "./modules/roles/roles.module";
import { StorageModule } from "./modules/storage/storage.module";
import { UsersModule } from "./modules/users/users.module";
import { BusinessesModule } from "./modules/businesses/businesses.module";
import { CentresModule } from "./modules/centres/centres.module";
import { DocumentsModule } from "./modules/documents/documents.module";
import { EmployersModule } from "./modules/employers/employers.module";
import { EnquiriesModule } from "./modules/enquiries/enquiries.module";
import { FundingModule } from "./modules/funding/funding.module";
import { JobsModule } from "./modules/jobs/jobs.module";
import { MailModule } from "./modules/mail/mail.module";
import { LocationsModule } from "./modules/locations/locations.module";
import { MentorshipModule } from "./modules/mentorship/mentorship.module";
import { PeopleModule } from "./modules/people/people.module";
import { ProfilesModule } from "./modules/profiles/profiles.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { SavedItemsModule } from "./modules/saved-items/saved-items.module";
import { ScholarshipsModule } from "./modules/scholarships/scholarships.module";
import { SkillsModule } from "./modules/skills/skills.module";
import { StaffInvitationsModule } from "./modules/staff-invitations/staff-invitations.module";
import { SummitModule } from "./modules/summit/summit.module";
import { TalentModule } from "./modules/talent/talent.module";
import { TrainingModule } from "./modules/training/training.module";
import { VerificationsModule } from "./modules/verifications/verifications.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow("JWT_ACCESS_SECRET"),
        signOptions: {
          expiresIn: Number(c.get("ACCESS_TOKEN_TTL_SECONDS", 900)),
        },
      }),
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      errorMessage: "Too many attempts. Try again in a minute.",
    }),
    PrismaModule,
    AuditModule,
    StorageModule,
    MailModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RolesModule,
    BusinessesModule,
    CentresModule,
    DocumentsModule,
    EmployersModule,
    EnquiriesModule,
    FundingModule,
    JobsModule,
    LocationsModule,
    MentorshipModule,
    PeopleModule,
    ProfilesModule,
    ReportsModule,
    SavedItemsModule,
    ScholarshipsModule,
    SkillsModule,
    StaffInvitationsModule,
    SummitModule,
    TalentModule,
    TrainingModule,
    VerificationsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ClientThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
