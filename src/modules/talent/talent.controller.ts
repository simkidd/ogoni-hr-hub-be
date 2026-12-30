import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { ListTalentQueryDto } from "./dto/talent.dto";
import { TalentService } from "./talent.service";

@ApiTags("talent")
@PublicRead()
@Controller("talent")
export class TalentController {
  constructor(private readonly talent: TalentService) {}

  @Get()
  @ResponseMessage("Talent retrieved.")
  list(@Query() query: ListTalentQueryDto) {
    return this.talent.list(query);
  }

  @Get("filters")
  @ResponseMessage("Talent filters retrieved.")
  filters() {
    return this.talent.filters();
  }

  @Get(":id")
  @ResponseMessage("Talent profile retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.talent.one(id);
  }
}
