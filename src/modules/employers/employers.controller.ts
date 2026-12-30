import { Body, Controller, Get, Put, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { SearchQueryDto } from "../../common/dto/page-query.dto";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { SaveEmployerDto } from "./dto/employer.dto";
import { EmployersService } from "./employers.service";

@ApiTags("employers")
@ApiBearerAuth()
@Controller("employers")
export class EmployersController {
  constructor(private readonly employers: EmployersService) {}

  @Get()
  @Roles("ADMIN")
  @ResponseMessage("Employers retrieved.")
  list(@Query() query: SearchQueryDto) {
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
}
