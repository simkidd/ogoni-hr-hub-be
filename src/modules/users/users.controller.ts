import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../../common/types/auth-user.type";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { ListUsersQueryDto } from "./dto/list-users-query.dto";
import { UpdateUserStatusDto } from "./dto/update-user-status.dto";
import { UsersService } from "./users.service";

@ApiTags("users")
@ApiBearerAuth()
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get() @Roles("ADMIN") @ResponseMessage("Users retrieved.") list(
    @Query() query: ListUsersQueryDto,
  ) {
    return this.users.list(query.page);
  }

  /** A suspended person is signed out everywhere at once. */
  @Patch(":id/status")
  @Roles("ADMIN")
  @ResponseMessage("Account updated.")
  setStatus(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.users.setStatus(user.id, id, dto.status);
  }
}
