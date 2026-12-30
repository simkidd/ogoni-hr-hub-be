import { UuidField } from "../../../common/decorators/fields.decorator";

/** Send one of the two. */
export class SaveItemDto {
  @UuidField({ optional: true }) jobId?: string;
  /** The id of a talent profile. */
  @UuidField({ optional: true }) personId?: string;
}
