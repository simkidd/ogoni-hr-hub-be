import {
  ApplicationStatus,
  OpportunityStatus,
} from "../../../generated/prisma/client";
import {
  DateField,
  EnumField,
  IntField,
  TextField,
} from "../../../common/decorators/fields.decorator";

const outcomes = [
  "SHORTLISTED",
  "ACCEPTED",
  "REJECTED",
] as const satisfies ApplicationStatus[];

export class SaveScholarshipDto {
  @TextField(120) name: string;
  @TextField(120) sponsor: string;
  @TextField(3000) description: string;
  @TextField(2000) eligibility: string;
  /** Whole naira. */
  @IntField(1, 1_000_000_000, { nullable: true }) amount?: number | null;
  @DateField({ nullable: true }) closesAt?: Date | null;
  @EnumField(OpportunityStatus) status: OpportunityStatus;
}

export class ApplyScholarshipDto {
  @TextField(2000, { nullable: true }) statement?: string | null;
}

export class DecideScholarshipDto {
  @EnumField(outcomes) status: (typeof outcomes)[number];
}
