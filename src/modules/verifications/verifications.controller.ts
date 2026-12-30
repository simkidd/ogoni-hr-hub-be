import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { QueueQueryDto, ReviewDto } from "./dto/verification.dto";
import { VerificationsService } from "./verifications.service";

@ApiTags("verifications")
@ApiBearerAuth()
@Roles("ADMIN", "VERIFICATION_OFFICER")
@Controller("verifications")
export class VerificationsController {
  constructor(private readonly verifications: VerificationsService) {}

  /** Waiting for a check, oldest first. */
  @Get()
  @ResponseMessage("Verification queue retrieved.")
  queue(@CurrentUser() user: AuthUser, @Query() query: QueueQueryDto) {
    return this.verifications.queue(user.id, query);
  }

  @Post(":id/review")
  @HttpCode(200)
  @ResponseMessage("Review saved.")
  review(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ReviewDto,
  ) {
    return this.verifications.review(user.id, id, dto);
  }
}
