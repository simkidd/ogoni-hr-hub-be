import { VerificationStatus } from "../../../generated/prisma/client";
import {
  EmailField,
  EnumField,
  PhoneField,
  TextField,
  UuidField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";
import { SELF_SERVICE_ROLES } from "../../roles/roles.constants";

type MemberRole = (typeof SELF_SERVICE_ROLES)[number];

export class ListPeopleQueryDto extends SearchQueryDto {
  @EnumField(SELF_SERVICE_ROLES, { nullable: true }) role?: MemberRole | null;
  @TextField(40, { nullable: true }) lga?: string | null;
  @EnumField(VerificationStatus, { nullable: true })
  verification?: VerificationStatus | null;
}

export class RegisterPersonDto {
  @UuidField() centreId: string;
  @TextField(120) fullName: string;
  @PhoneField() phone: string;
  @EmailField() email: string;
  /** Typed by the person at the centre. The officer must not choose it. */
  @TextField(128) password: string;
  @EnumField(SELF_SERVICE_ROLES) accountType: MemberRole;
  @UuidField() communityId: string;
}
