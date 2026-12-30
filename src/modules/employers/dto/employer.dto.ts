import { TextField } from "../../../common/decorators/fields.decorator";

export class SaveEmployerDto {
  @TextField(120) name: string;
  @TextField(60) industry: string;
  @TextField(120) location: string;
  @TextField(1000, { nullable: true }) description?: string | null;
}
