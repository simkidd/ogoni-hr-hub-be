import { MinLength } from "class-validator";
import {
  EmailField,
  EnumField,
  PhoneField,
  TextField,
  UuidField,
} from "../../../common/decorators/fields.decorator";
import { STAFF_ROLES } from "../../roles/roles.constants";

export class InviteStaffDto {
  @EmailField() email: string;
  @EnumField(STAFF_ROLES) role: string;
  /** Only for registration officers. */
  @UuidField({ optional: true }) centreId?: string;
}

export class AcceptInvitationDto {
  @TextField(200) token: string;
  @TextField(120) fullName: string;
  @PhoneField() phone: string;
  @TextField(128) @MinLength(10) password: string;
}
