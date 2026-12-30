import { TextField } from "../../../common/decorators/fields.decorator";
import { PageQueryDto } from "../../../common/dto/page-query.dto";

export class ListAuditQueryDto extends PageQueryDto {
  /** The start of an action name, for example "funding". */
  @TextField(60, { nullable: true }) action?: string | null;
}
