import {
  JobApplicationStatus,
  JobStatus,
  JobType,
  PayPeriod,
} from "../../../generated/prisma/client";
import {
  DateField,
  EnumField,
  IntField,
  TextField,
  TextListField,
  UuidField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";

const MAX_PAY = 1_000_000_000;
const outcomes = [
  "SHORTLISTED",
  "INTERVIEW",
  "HIRED",
  "REJECTED",
] as const satisfies JobApplicationStatus[];

export class ListJobsQueryDto extends SearchQueryDto {
  @TextField(60, { nullable: true }) category?: string | null;
  @TextField(120, { nullable: true }) location?: string | null;
  @EnumField(JobType, { nullable: true }) type?: JobType | null;
}

export class CreateJobDto {
  @TextField(120) title: string;
  @TextField(60) category: string;
  @EnumField(JobType) type: JobType;
  @TextField(120) location: string;
  @TextField(5000) description: string;
  @TextField(3000, { nullable: true }) requirements?: string | null;
  @TextListField(15, 40, { optional: true }) skills?: string[];
  @IntField(0, MAX_PAY, { nullable: true }) payMin?: number | null;
  @IntField(0, MAX_PAY, { nullable: true }) payMax?: number | null;
  @EnumField(PayPeriod, { nullable: true }) payPeriod?: PayPeriod | null;
  @IntField(1, 1000, { optional: true }) openings?: number;
  @DateField({ nullable: true }) closesAt?: Date | null;
  @EnumField(JobStatus, { optional: true }) status?: JobStatus;
}

export class UpdateJobDto {
  @TextField(120, { optional: true }) title?: string;
  @TextField(60, { optional: true }) category?: string;
  @EnumField(JobType, { optional: true }) type?: JobType;
  @TextField(120, { optional: true }) location?: string;
  @TextField(5000, { optional: true }) description?: string;
  @TextField(3000, { nullable: true }) requirements?: string | null;
  @TextListField(15, 40, { optional: true }) skills?: string[];
  @IntField(0, MAX_PAY, { nullable: true }) payMin?: number | null;
  @IntField(0, MAX_PAY, { nullable: true }) payMax?: number | null;
  @EnumField(PayPeriod, { nullable: true }) payPeriod?: PayPeriod | null;
  @IntField(1, 1000, { optional: true }) openings?: number;
  @DateField({ nullable: true }) closesAt?: Date | null;
  @EnumField(JobStatus, { optional: true }) status?: JobStatus;
}

export class ApplyDto {
  @TextField(2000, { nullable: true }) coverNote?: string | null;
}

const applicantStatuses = [
  "SUBMITTED",
  ...outcomes,
] as const satisfies JobApplicationStatus[];

/** Leave out `jobId` for the applicants of every job. */
export class ListApplicantsQueryDto extends SearchQueryDto {
  @UuidField({ optional: true }) jobId?: string;
  @EnumField(applicantStatuses, { optional: true })
  status?: (typeof applicantStatuses)[number];
}

export class DecideDto {
  @EnumField(outcomes) status: (typeof outcomes)[number];
}
