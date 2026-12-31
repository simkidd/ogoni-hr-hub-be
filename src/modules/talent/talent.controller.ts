import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { ListTalentQueryDto, MatchTalentQueryDto } from "./dto/talent.dto";
import { TalentService } from "./talent.service";

@ApiTags("talent")
@Controller("talent")
export class TalentController {
  constructor(private readonly talent: TalentService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Talent retrieved.")
  list(@Query() query: ListTalentQueryDto) {
    return this.talent.list(query);
  }

  @Get("filters")
  @PublicRead()
  @ResponseMessage("Talent filters retrieved.")
  filters() {
    return this.talent.filters();
  }

  @Get("matches")
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Matching people retrieved.")
  matches(@CurrentUser() user: AuthUser, @Query() query: MatchTalentQueryDto) {
    return this.talent.matches(user.id, query);
  }

  @Get(":id")
  @PublicRead()
  @ResponseMessage("Talent profile retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.talent.one(id);
  }
}
