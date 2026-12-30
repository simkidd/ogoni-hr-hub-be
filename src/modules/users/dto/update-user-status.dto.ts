import { UserStatus } from "../../../generated/prisma/client";
import { EnumField } from "../../../common/decorators/fields.decorator";

export class UpdateUserStatusDto {
  @EnumField(UserStatus) status: UserStatus;
}
