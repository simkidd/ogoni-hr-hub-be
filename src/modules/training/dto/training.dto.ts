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

export class SaveTrainingDto {
  @TextField(120) title: string;
  @TextField(120) provider: string;
  @TextField(3000) description: string;
  @TextField(120, { nullable: true }) location?: string | null;
  @IntField(1, 100_000, { nullable: true }) places?: number | null;
  @DateField({ nullable: true }) startsAt?: Date | null;
  @DateField({ nullable: true }) endsAt?: Date | null;
  @DateField({ nullable: true }) closesAt?: Date | null;
  @EnumField(OpportunityStatus) status: OpportunityStatus;
}

export class ApplyTrainingDto {
  @TextField(2000, { nullable: true }) statement?: string | null;
}

export class DecideTrainingDto {
  @EnumField(outcomes) status: (typeof outcomes)[number];
}
