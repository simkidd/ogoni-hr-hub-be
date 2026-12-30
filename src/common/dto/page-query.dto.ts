import { IntField, TextField } from "../decorators/fields.decorator";

export class PageQueryDto {
  @IntField(1, 100_000, { optional: true }) page: number = 1;
  @IntField(1, 50, { optional: true }) limit: number = 24;
}

export class SearchQueryDto extends PageQueryDto {
  @TextField(100, { nullable: true }) q?: string | null;
}
