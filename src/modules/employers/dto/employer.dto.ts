import { VerificationStatus } from "../../../generated/prisma/client";
import {
  EnumField,
  TextField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";

export class SaveEmployerDto {
  @TextField(120) name: string;
  @TextField(60) industry: string;
  @TextField(120) location: string;
  @TextField(1000, { nullable: true }) description?: string | null;
}

export class ListEmployersQueryDto extends SearchQueryDto {
  @EnumField(VerificationStatus, { nullable: true })
  verification?: VerificationStatus | null;
}
