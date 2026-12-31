import { EnumField } from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";
import { ROLES } from "../../roles/roles.constants";

const groups = ["STAFF", "MEMBER"] as const;

export class ListUsersQueryDto extends SearchQueryDto {
  @EnumField(groups, { nullable: true }) group?: (typeof groups)[number] | null;
  @EnumField(ROLES, { nullable: true }) role?: string | null;
}
