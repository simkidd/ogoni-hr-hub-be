import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Throttle } from "@nestjs/throttler";
import { PageQueryDto } from "../../common/dto/page-query.dto";
import { Public } from "../../common/decorators/public.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  MyEnquiriesQueryDto,
  SendEnquiryDto,
  UpdateEnquiryDto,
} from "./dto/enquiry.dto";
import { EnquiriesService } from "./enquiries.service";

@ApiTags("enquiries")
@Controller("enquiries")
export class EnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  @Post()
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ResponseMessage("Enquiry sent.")
  send(@Body() dto: SendEnquiryDto) {
    return this.enquiries.send(dto);
  }

  @Get("mine")
  @ApiBearerAuth()
  @ResponseMessage("Enquiries retrieved.")
  mine(@CurrentUser() user: AuthUser, @Query() query: MyEnquiriesQueryDto) {
    return this.enquiries.mine(user.id, query);
  }

  /** Messages to the hub itself. */
  @Get()
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Enquiries retrieved.")
  hub(@Query() query: PageQueryDto) {
    return this.enquiries.hub(query);
  }

  @Patch(":id")
  @ApiBearerAuth()
  @ResponseMessage("Enquiry updated.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnquiryDto,
  ) {
    return this.enquiries.update(user, id, dto);
  }
}
