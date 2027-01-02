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
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { BusinessesService } from "./businesses.service";
import {
  CreateBusinessDto,
  ListBusinessesQueryDto,
  ManageBusinessesQueryDto,
  RegisterBusinessDto,
  UpdateBusinessDto,
} from "./dto/business.dto";

@ApiTags("businesses")
@Controller("businesses")
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Businesses retrieved.")
  list(@Query() query: ListBusinessesQueryDto) {
    return this.businesses.list(query);
  }

  @Get("filters")
  @PublicRead()
  @ResponseMessage("Business filters retrieved.")
  filters() {
    return this.businesses.filters();
  }

  @Get("mine")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Your businesses retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.businesses.mine(user.id);
  }

  /** Registration officers see only businesses registered at their own centres. */
  @Get("manage")
  @ApiBearerAuth()
  @Roles("ADMIN", "REGISTRATION_OFFICER", "VERIFICATION_OFFICER")
  @ResponseMessage("Businesses retrieved.")
  manage(
    @CurrentUser() user: AuthUser,
    @Query() query: ManageBusinessesQueryDto,
  ) {
    return this.businesses.manage(user, query);
  }

  /** With the owner's contact details, documents and earlier checks. */
  @Get("manage/:id")
  @ApiBearerAuth()
  @Roles("ADMIN", "REGISTRATION_OFFICER", "VERIFICATION_OFFICER")
  @ResponseMessage("Business retrieved.")
  manageOne(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.businesses.manageOne(user, id);
  }

  @Post()
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Business added.")
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBusinessDto) {
    return this.businesses.create(user.id, dto);
  }

  @Post("register")
  @ApiBearerAuth()
  @Roles("ADMIN", "REGISTRATION_OFFICER")
  @ResponseMessage("Business registered.")
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterBusinessDto) {
    return this.businesses.register(user, dto);
  }

  @Patch(":id")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Business updated.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businesses.update(user.id, id, dto);
  }

  @Get(":id")
  @PublicRead()
  @ResponseMessage("Business retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.businesses.one(id);
  }
}
