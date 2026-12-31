import { PageQueryDto } from "../../../common/dto/page-query.dto";
import { EnquiryStatus } from "../../../generated/prisma/client";
import {
  EmailField,
  EnumField,
  PhoneField,
  TextField,
  UuidField,
} from "../../../common/decorators/fields.decorator";

const updates = ["READ", "REPLIED"] as const satisfies EnquiryStatus[];

/** To a business, to a person, or to the hub when neither is given. */
export class SendEnquiryDto {
  @UuidField({ optional: true }) businessId?: string;
  @UuidField({ optional: true }) recipientId?: string;
  @TextField(120) name: string;
  /** An email or a phone number is needed, so the reader can reply. */
  @EmailField({ nullable: true }) email?: string | null;
  @PhoneField({ nullable: true }) phone?: string | null;
  @TextField(1000) message: string;
}

export class MyEnquiriesQueryDto extends PageQueryDto {
  @EnumField(EnquiryStatus, { optional: true }) status?: EnquiryStatus;
}

export class UpdateEnquiryDto {
  @EnumField(updates) status: (typeof updates)[number];
}
