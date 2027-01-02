import { ApplicationStatus } from "../../generated/prisma/client";
import { EnumField } from "../decorators/fields.decorator";
import { PageQueryDto } from "./page-query.dto";

const shown = [
  "SUBMITTED",
  "SHORTLISTED",
  "ACCEPTED",
  "REJECTED",
] as const satisfies ApplicationStatus[];

/** For the people who applied for one course or scholarship. */
export class ApplicantsQueryDto extends PageQueryDto {
  @EnumField(shown, { optional: true }) status?: (typeof shown)[number];
}
