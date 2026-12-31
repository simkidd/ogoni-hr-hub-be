import {
  DayField,
  TextField,
} from "../../../common/decorators/fields.decorator";

/** Leave everything out for all time and all areas. */
export class ReportQueryDto {
  @DayField({ nullable: true }) from?: string | null;
  @DayField({ nullable: true }) to?: string | null;
  @TextField(40, { nullable: true }) lga?: string | null;
}
