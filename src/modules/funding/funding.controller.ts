import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  DecideApplicationDto,
  ListApplicationsQueryDto,
  ListProgrammesQueryDto,
  SaveProgrammeDto,
  StartApplicationDto,
  UpdateApplicationDto,
} from "./dto/funding.dto";
import { FundingService } from "./funding.service";

@ApiTags("funding")
@Controller("funding")
export class FundingController {
  constructor(private readonly funding: FundingService) {}

  @Get("programmes")
  @PublicRead()
  @ResponseMessage("Funding programmes retrieved.")
  programmes(@Query() query: ListProgrammesQueryDto) {
    return this.funding.programmes(query);
  }

  @Get("programmes/filters")
  @PublicRead()
  @ResponseMessage("Funding filters retrieved.")
  filters() {
    return this.funding.filters();
  }

  @Get("programmes/manage")
  @ApiBearerAuth()
  @Roles("ADMIN", "FUNDING_REVIEWER")
  @ResponseMessage("Funding programmes retrieved.")
  manage() {
    return this.funding.manage();
  }

  @Post("programmes")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Funding programme added.")
  addProgramme(@CurrentUser() user: AuthUser, @Body() dto: SaveProgrammeDto) {
    return this.funding.addProgramme(user.id, dto);
  }

  @Put("programmes/:id")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Funding programme updated.")
  updateProgramme(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SaveProgrammeDto,
  ) {
    return this.funding.updateProgramme(user.id, id, dto);
  }

  @Get("programmes/:id")
  @PublicRead()
  @ResponseMessage("Funding programme retrieved.")
  programme(@Param("id", ParseUUIDPipe) id: string) {
    return this.funding.programme(id);
  }

  @Get("applications")
  @ApiBearerAuth()
  @Roles("ADMIN", "FUNDING_REVIEWER")
  @ResponseMessage("Applications retrieved.")
  applications(@Query() query: ListApplicationsQueryDto) {
    return this.funding.applications(query);
  }

  @Get("applications/mine")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Your applications retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.funding.mine(user.id);
  }

  @Get("applications/:id")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN", "ADMIN", "FUNDING_REVIEWER")
  @ResponseMessage("Application retrieved.")
  application(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.funding.application(user, id);
  }

  @Post("applications")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Draft saved.")
  start(@CurrentUser() user: AuthUser, @Body() dto: StartApplicationDto) {
    return this.funding.start(user, dto);
  }

  @Patch("applications/:id")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Draft saved.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationDto,
  ) {
    return this.funding.update(user, id, dto);
  }

  /** Deletes the files that were added to it too. */
  @Delete("applications/:id")
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Draft deleted.")
  remove(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.funding.remove(user, id);
  }

  @Post("applications/:id/submit")
  @HttpCode(200)
  @ApiBearerAuth()
  @Roles("ENTREPRENEUR", "ARTISAN")
  @ResponseMessage("Application submitted.")
  submit(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.funding.submit(user, id);
  }

  @Post("applications/:id/decision")
  @HttpCode(200)
  @ApiBearerAuth()
  @Roles("ADMIN", "FUNDING_REVIEWER")
  @ResponseMessage("Application updated.")
  decide(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: DecideApplicationDto,
  ) {
    return this.funding.decide(user, id, dto);
  }
}
