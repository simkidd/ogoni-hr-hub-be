import { DocumentType } from "../../../generated/prisma/client";
import {
  EnumField,
  UuidField,
} from "../../../common/decorators/fields.decorator";

const outcomes = ["VERIFIED", "CHANGES_REQUESTED", "REJECTED"] as const;

export class UploadDocumentDto {
  @EnumField(DocumentType) type: DocumentType;
  @UuidField({ optional: true }) businessId?: string;
  @UuidField({ optional: true }) fundingApplicationId?: string;
}

export class ReviewDocumentDto {
  @EnumField(outcomes) status: (typeof outcomes)[number];
}
