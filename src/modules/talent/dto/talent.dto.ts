import { Availability } from "../../../generated/prisma/client";
import {
  EnumField,
  TextField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";

export class ListTalentQueryDto extends SearchQueryDto {
  @TextField(80, { nullable: true }) occupation?: string | null;
  @TextField(40, { nullable: true }) lga?: string | null;
  @EnumField(Availability, { nullable: true })
  availability?: Availability | null;
}
