import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { PageQueryDto } from "../../common/dto/page-query.dto";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  AnswerRequestDto,
  RequestMentorDto,
  SaveMentorDto,
} from "./dto/mentorship.dto";
import { MentorshipService } from "./mentorship.service";

@ApiTags("mentorship")
@ApiBearerAuth()
@Controller("mentorship")
export class MentorshipController {
  constructor(private readonly mentorship: MentorshipService) {}

  @Get("mentors")
  @ResponseMessage("Mentors retrieved.")
  mentors(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    return this.mentorship.mentors(user.id, query);
  }

  /** Null until the person offers mentorship. */
  @Get("profile")
  @ResponseMessage("Mentor profile retrieved.")
  profile(@CurrentUser() user: AuthUser) {
    return this.mentorship.profile(user.id);
  }

  @Put("profile")
  @Roles("DIASPORA", "PROFESSIONAL", "ENTREPRENEUR")
  @ResponseMessage("Mentor profile saved.")
  save(@CurrentUser() user: AuthUser, @Body() dto: SaveMentorDto) {
    return this.mentorship.save(user.id, dto);
  }

  @Get("requests")
  @ResponseMessage("Mentorship requests retrieved.")
  requests(@CurrentUser() user: AuthUser) {
    return this.mentorship.requests(user.id);
  }

  @Post("requests")
  @ResponseMessage("Request sent.")
  request(@CurrentUser() user: AuthUser, @Body() dto: RequestMentorDto) {
    return this.mentorship.request(user.id, dto);
  }

  @Post("requests/:id/answer")
  @HttpCode(200)
  @ResponseMessage("Request updated.")
  answer(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AnswerRequestDto,
  ) {
    return this.mentorship.answer(user.id, id, dto);
  }
}
