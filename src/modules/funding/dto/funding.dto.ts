import {
  DocumentType,
  FundingStatus,
  FundingType,
  OpportunityStatus,
} from "../../../generated/prisma/client";
import { ArrayUnique, IsArray, IsEnum } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import {
  DateField,
  EnumField,
  IntField,
  TextField,
  UuidField,
} from "../../../common/decorators/fields.decorator";
import {
  PageQueryDto,
  SearchQueryDto,
} from "../../../common/dto/page-query.dto";

const MAX_AMOUNT = 1_000_000_000;
const publicStatuses = ["OPEN", "PAUSED", "CLOSED"] as const;
const submitted = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "APPROVED",
  "REJECTED",
] as const satisfies FundingStatus[];
const decisions = [
  "UNDER_REVIEW",
  "SHORTLISTED",
  "APPROVED",
  "REJECTED",
] as const satisfies FundingStatus[];

export class ListProgrammesQueryDto extends PageQueryDto {
  @EnumField(FundingType, { nullable: true }) type?: FundingType | null;
  @TextField(120, { nullable: true }) sponsor?: string | null;
  /** Programmes that offer at least this much. */
  @IntField(0, MAX_AMOUNT, { nullable: true }) amount?: number | null;
  @EnumField(publicStatuses, { nullable: true }) status?:
    (typeof publicStatuses)[number] | null;
}

export class SaveProgrammeDto {
  @TextField(120) name: string;
  @TextField(120) sponsor: string;
  @EnumField(FundingType) type: FundingType;
  @IntField(1, MAX_AMOUNT) maxAmount: number;
  @TextField(2000) supports: string;
  @TextField(2000) eligibility: string;
  @ApiProperty({ enum: DocumentType, isArray: true })
  @IsArray()
  @ArrayUnique()
  @IsEnum(DocumentType, { each: true })
  requiredDocuments: DocumentType[];
  @EnumField(OpportunityStatus) status: OpportunityStatus;
  /** Leave empty when applications are accepted all year. */
  @DateField({ nullable: true }) closesAt?: Date | null;
}

export class StartApplicationDto {
  @UuidField() programmeId: string;
  @UuidField() businessId: string;
}

export class UpdateApplicationDto {
  @UuidField({ optional: true }) businessId?: string;
  @IntField(1, MAX_AMOUNT, { nullable: true }) amountRequested?: number | null;
  @TextField(2000, { nullable: true }) purpose?: string | null;
}

export class ListApplicationsQueryDto extends SearchQueryDto {
  @EnumField(submitted, { nullable: true }) status?:
    (typeof submitted)[number] | null;
  @UuidField({ optional: true }) programmeId?: string;
}

export class DecideApplicationDto {
  @EnumField(decisions) status: (typeof decisions)[number];
  /** Required when rejecting. The applicant sees it. */
  @TextField(1000, { nullable: true }) note?: string | null;
}
