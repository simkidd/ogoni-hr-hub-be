import { Availability } from "../../../generated/prisma/client";
import {
  EnumField,
  TextField,
  UuidField,
} from "../../../common/decorators/fields.decorator";
import {
  PageQueryDto,
  SearchQueryDto,
} from "../../../common/dto/page-query.dto";

export class MatchTalentQueryDto extends PageQueryDto {
  /** Leave out to match all open jobs. */
  @UuidField({ optional: true }) jobId?: string;
}

export class ListTalentQueryDto extends SearchQueryDto {
  @TextField(80, { nullable: true }) occupation?: string | null;
  @TextField(40, { nullable: true }) lga?: string | null;
  @TextField(80, { nullable: true }) community?: string | null;
  @EnumField(Availability, { nullable: true })
  availability?: Availability | null;
}
