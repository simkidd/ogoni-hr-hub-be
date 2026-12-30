import { VerificationStatus } from "../../../generated/prisma/client";
import {
  BooleanField,
  EnumField,
  IntField,
  TextField,
  TextListField,
  UuidField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";

class BusinessDetailsDto {
  @TextField(1000, { nullable: true }) description?: string | null;
  @TextListField(20, 60, { optional: true }) products?: string[];
  @IntField(0, 200, { nullable: true }) yearsOperating?: number | null;
  @IntField(0, 100_000, { nullable: true }) employeeCount?: number | null;
  @TextField(1000, { nullable: true }) mainChallenge?: string | null;
  @TextListField(10, 60, { optional: true }) fundingInterests?: string[];
  /** Shows the business in the public directory. */
  @BooleanField({ optional: true }) isPublic?: boolean;
}

export class CreateBusinessDto extends BusinessDetailsDto {
  @TextField(120) name: string;
  @TextField(60) category: string;
  @UuidField() communityId: string;
}

export class UpdateBusinessDto extends BusinessDetailsDto {
  @TextField(120, { optional: true }) name?: string;
  @TextField(60, { optional: true }) category?: string;
  @UuidField({ optional: true }) communityId?: string;
}

/** An officer registering a business for its owner. */
export class RegisterBusinessDto extends CreateBusinessDto {
  @UuidField() ownerId: string;
  @UuidField() centreId: string;
}

export class ListBusinessesQueryDto extends SearchQueryDto {
  @TextField(60, { nullable: true }) category?: string | null;
  @TextField(40, { nullable: true }) lga?: string | null;
  @TextField(80, { nullable: true }) community?: string | null;
}

export class ManageBusinessesQueryDto extends ListBusinessesQueryDto {
  @EnumField(VerificationStatus, { nullable: true })
  verification?: VerificationStatus | null;
}
