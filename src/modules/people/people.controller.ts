import {
  Body,
  Controller,
  Get,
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
import { ListPeopleQueryDto, RegisterPersonDto } from "./dto/people.dto";
import { PeopleService } from "./people.service";

/** Members, as staff see them. Registration officers see only people registered at their own centres. */
@ApiTags("people")
@ApiBearerAuth()
@Roles("ADMIN", "REGISTRATION_OFFICER", "VERIFICATION_OFFICER")
@Controller("people")
export class PeopleController {
  constructor(private readonly people: PeopleService) {}

  @Get()
  @ResponseMessage("People retrieved.")
  list(@CurrentUser() user: AuthUser, @Query() query: ListPeopleQueryDto) {
    return this.people.list(user, query);
  }

  @Get(":id")
  @ResponseMessage("Person retrieved.")
  one(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.people.one(user, id);
  }

  @Post()
  @Roles("ADMIN", "REGISTRATION_OFFICER")
  @ResponseMessage("Person registered.")
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterPersonDto) {
    return this.people.register(user, dto);
  }
}
