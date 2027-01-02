import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { ApplicantsQueryDto } from "../../common/dto/applicants-query.dto";
import { PageQueryDto } from "../../common/dto/page-query.dto";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  ApplyScholarshipDto,
  DecideScholarshipDto,
  SaveScholarshipDto,
} from "./dto/scholarship.dto";
import { ScholarshipsService } from "./scholarships.service";

@ApiTags("scholarships")
@Controller("scholarships")
export class ScholarshipsController {
  constructor(private readonly scholarship: ScholarshipsService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Scholarships retrieved.")
  list(@Query() query: PageQueryDto) {
    return this.scholarship.list(query);
  }

  @Get("manage")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Scholarships retrieved.")
  manage() {
    return this.scholarship.manage();
  }

  @Get("applications/mine")
  @ApiBearerAuth()
  @ResponseMessage("Your applications retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.scholarship.mine(user.id);
  }

  @Post("applications/:id/withdraw")
  @HttpCode(200)
  @ApiBearerAuth()
  @ResponseMessage("Application withdrawn.")
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.scholarship.withdraw(user.id, id);
  }

  @Post("applications/:id/decision")
  @HttpCode(200)
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Application updated.")
  decide(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: DecideScholarshipDto,
  ) {
    return this.scholarship.decide(user.id, id, dto);
  }

  @Post()
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Scholarship added.")
  add(@CurrentUser() user: AuthUser, @Body() dto: SaveScholarshipDto) {
    return this.scholarship.add(user.id, dto);
  }

  @Put(":id")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Scholarship updated.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SaveScholarshipDto,
  ) {
    return this.scholarship.update(user.id, id, dto);
  }

  @Get(":id/applications")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Applications retrieved.")
  applicants(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: ApplicantsQueryDto,
  ) {
    return this.scholarship.applicants(id, query);
  }

  @Post(":id/applications")
  @ApiBearerAuth()
  @Roles("ARTISAN", "PROFESSIONAL")
  @ResponseMessage("Application sent.")
  apply(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ApplyScholarshipDto,
  ) {
    return this.scholarship.apply(user.id, id, dto);
  }

  @Get(":id")
  @PublicRead()
  @ResponseMessage("Scholarship retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.scholarship.one(id);
  }
}
