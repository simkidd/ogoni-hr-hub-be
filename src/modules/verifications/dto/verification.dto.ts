import {
  EnumField,
  TextField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";

export const subjects = ["person", "business", "employer"] as const;
const outcomes = ["VERIFIED", "CHANGES_REQUESTED", "REJECTED"] as const;

export class QueueQueryDto extends SearchQueryDto {
  @EnumField(subjects, { nullable: true }) type?:
    (typeof subjects)[number] | null;
  /** Leaves out employers, because they have no LGA. */
  @TextField(40, { nullable: true }) lga?: string | null;
}

export class ReviewDto {
  @EnumField(outcomes) status: (typeof outcomes)[number];
  /** Required unless the outcome is VERIFIED. The person sees it. */
  @TextField(1000, { nullable: true }) note?: string | null;
}
