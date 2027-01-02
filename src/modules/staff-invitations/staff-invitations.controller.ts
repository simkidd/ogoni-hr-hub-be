import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Throttle } from "@nestjs/throttler";
import { Public } from "../../common/decorators/public.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  AcceptInvitationDto,
  InviteStaffDto,
} from "./dto/staff-invitation.dto";
import { StaffInvitationsService } from "./staff-invitations.service";

@ApiTags("staff invitations")
@ApiBearerAuth()
@Roles("ADMIN")
@Controller("staff-invitations")
export class StaffInvitationsController {
  constructor(private readonly invitations: StaffInvitationsService) {}

  @Get()
  @ResponseMessage("Invitations retrieved.")
  list() {
    return this.invitations.list();
  }

  /** Emails the link. Returns the token only when no email was sent, so the admin can pass it on. */
  @Post()
  @ResponseMessage("Invitation created.")
  invite(@CurrentUser() user: AuthUser, @Body() dto: InviteStaffDto) {
    return this.invitations.invite(user.id, dto);
  }

  @Delete(":id")
  @ResponseMessage("Invitation cancelled.")
  revoke(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.invitations.revoke(user.id, id);
  }

  @Post("accept")
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ResponseMessage("Account created. Log in to continue.")
  accept(@Body() dto: AcceptInvitationDto) {
    return this.invitations.accept(dto);
  }
}
