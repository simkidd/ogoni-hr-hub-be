import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { CentresService } from "./centres.service";
import { CreateCentreDto, UpdateCentreDto } from "./dto/centre.dto";

@ApiTags("centres")
@Controller("centres")
export class CentresController {
  constructor(private readonly centres: CentresService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Centres retrieved.")
  list() {
    return this.centres.list();
  }

  /** The signed-in officer's centres, with today's numbers. */
  @Get("mine")
  @ApiBearerAuth()
  @Roles("REGISTRATION_OFFICER")
  @ResponseMessage("Your centres retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.centres.mine(user.id);
  }

  @Get("manage")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Centres retrieved.")
  manage() {
    return this.centres.manage();
  }

  @Post()
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Centre added.")
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCentreDto) {
    return this.centres.create(user.id, dto);
  }

  @Patch(":id")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Centre updated.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateCentreDto,
  ) {
    return this.centres.update(user.id, id, dto);
  }

  @Put(":id/officers/:userId")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Officer assigned.")
  assign(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("userId", ParseUUIDPipe) userId: string,
  ) {
    return this.centres.assign(user.id, id, userId);
  }

  @Delete(":id/officers/:userId")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Officer removed.")
  unassign(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("userId", ParseUUIDPipe) userId: string,
  ) {
    return this.centres.unassign(user.id, id, userId);
  }
}
