import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from "class-validator";
import { SummitCategory, SummitStatus } from "../../../generated/prisma/client";
import {
  EnumField,
  IntField,
  TextField,
} from "../../../common/decorators/fields.decorator";
import { SearchQueryDto } from "../../../common/dto/page-query.dto";

const resolutions = ["MERGE", "KEEP_BOTH"] as const;

export class ListSummitQueryDto extends SearchQueryDto {
  @EnumField(SummitStatus, { nullable: true }) status?: SummitStatus | null;
  @EnumField(SummitCategory, { nullable: true })
  category?: SummitCategory | null;
  @TextField(40, { nullable: true }) lga?: string | null;
}

export class SummitRowDto {
  /** The row's number in the file. */
  @IntField(1, 1_000_000) rowNumber: number;
  @TextField(120) fullName: string;
  @TextField(40, { nullable: true }) phone?: string | null;
  @TextField(200, { nullable: true }) email?: string | null;
  @TextField(40, { nullable: true }) lga?: string | null;
  @TextField(80, { nullable: true }) community?: string | null;
  @TextField(80, { nullable: true }) occupation?: string | null;
  @EnumField(SummitCategory, { optional: true }) category?: SummitCategory;
}

/** Send a large file in parts of up to 200 rows, all with the same file name. */
export class ImportSummitDto {
  @TextField(200) sourceFile: string;
  @ApiProperty({ type: [SummitRowDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => SummitRowDto)
  rows: SummitRowDto[];
}

export class ClassifyDto {
  @EnumField(SummitCategory) category: SummitCategory;
}

export class ResolveDuplicateDto {
  @EnumField(resolutions) action: (typeof resolutions)[number];
}
