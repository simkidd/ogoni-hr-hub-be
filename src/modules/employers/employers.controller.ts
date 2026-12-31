import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { ListEmployersQueryDto, SaveEmployerDto } from "./dto/employer.dto";
import { EmployersService } from "./employers.service";

@ApiTags("employers")
@ApiBearerAuth()
@Controller("employers")
export class EmployersController {
  constructor(private readonly employers: EmployersService) {}

  @Get()
  @Roles("ADMIN")
  @ResponseMessage("Employers retrieved.")
  list(@Query() query: ListEmployersQueryDto) {
    return this.employers.list(query);
  }

  /** Null until the organisation has been added. */
  @Get("mine")
  @Roles("EMPLOYER")
  @ResponseMessage("Your organisation retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.employers.mine(user.id);
  }

  /** Adds the organisation the first time, then updates it. */
  @Put("mine")
  @Roles("EMPLOYER")
  @ResponseMessage("Organisation saved.")
  save(@CurrentUser() user: AuthUser, @Body() dto: SaveEmployerDto) {
    return this.employers.save(user.id, dto);
  }

  /** With the owner's contact details and earlier checks. */
  @Get(":id")
  @Roles("ADMIN", "VERIFICATION_OFFICER")
  @ResponseMessage("Employer retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.employers.one(id);
  }
}
