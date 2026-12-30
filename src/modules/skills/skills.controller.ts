import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { SearchQueryDto } from "../../common/dto/page-query.dto";
import { SkillsService } from "./skills.service";

@ApiTags("skills")
@Controller("skills")
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Skills retrieved.")
  list(@Query() query: SearchQueryDto) {
    return this.skills.list(query);
  }
}
