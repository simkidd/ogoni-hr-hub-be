import { CentreStatus } from "../../../generated/prisma/client";
import {
  EnumField,
  TextField,
  UuidField,
} from "../../../common/decorators/fields.decorator";

export class CreateCentreDto {
  @TextField(120) name: string;
  @UuidField() communityId: string;
  @EnumField(CentreStatus, { optional: true }) status?: CentreStatus;
}

export class UpdateCentreDto {
  @TextField(120, { optional: true }) name?: string;
  @EnumField(CentreStatus, { optional: true }) status?: CentreStatus;
}
