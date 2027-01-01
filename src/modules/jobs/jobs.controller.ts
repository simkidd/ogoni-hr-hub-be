import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { PageQueryDto } from "../../common/dto/page-query.dto";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  ApplyDto,
  CreateJobDto,
  DecideDto,
  ListApplicantsQueryDto,
  ListJobsQueryDto,
  UpdateJobDto,
} from "./dto/job.dto";
import { JobsService } from "./jobs.service";

@ApiTags("jobs")
@Controller("jobs")
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Jobs retrieved.")
  list(@Query() query: ListJobsQueryDto) {
    return this.jobs.list(query);
  }

  /** Locations, and how many jobs each category has for the other filters in use. */
  @Get("filters")
  @PublicRead()
  @ResponseMessage("Job filters retrieved.")
  filters(@Query() query: ListJobsQueryDto) {
    return this.jobs.filters(query);
  }

  @Get("matches")
  @ApiBearerAuth()
  @Roles("ARTISAN", "PROFESSIONAL")
  @ResponseMessage("Matching jobs retrieved.")
  matches(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    return this.jobs.matches(user.id, query);
  }

  @Get("mine")
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Your jobs retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.jobs.mine(user.id);
  }

  /** Who applied for any of this employer's jobs, longest waiting first. */
  @Get("applicants")
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Applicants retrieved.")
  allApplicants(
    @CurrentUser() user: AuthUser,
    @Query() query: ListApplicantsQueryDto,
  ) {
    return this.jobs.applicants(user.id, query);
  }

  @Get("applications/mine")
  @ApiBearerAuth()
  @Roles("ARTISAN", "PROFESSIONAL")
  @ResponseMessage("Your applications retrieved.")
  myApplications(@CurrentUser() user: AuthUser) {
    return this.jobs.myApplications(user.id);
  }

  @Post("applications/:id/withdraw")
  @HttpCode(200)
  @ApiBearerAuth()
  @Roles("ARTISAN", "PROFESSIONAL")
  @ResponseMessage("Application withdrawn.")
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.jobs.withdraw(user.id, id);
  }

  @Post("applications/:id/decision")
  @HttpCode(200)
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Applicant updated.")
  decide(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: DecideDto,
  ) {
    return this.jobs.decide(user.id, id, dto);
  }

  @Post()
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Job saved.")
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateJobDto) {
    return this.jobs.create(user.id, dto);
  }

  @Patch(":id")
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Job updated.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobs.update(user.id, id, dto);
  }

  @Get(":id/applications")
  @ApiBearerAuth()
  @Roles("EMPLOYER")
  @ResponseMessage("Applicants retrieved.")
  applicants(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: PageQueryDto,
  ) {
    return this.jobs.applicantsOf(user.id, id, query);
  }

  @Post(":id/applications")
  @ApiBearerAuth()
  @Roles("ARTISAN", "PROFESSIONAL")
  @ResponseMessage("Application sent.")
  apply(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ApplyDto,
  ) {
    return this.jobs.apply(user.id, id, dto);
  }

  @Get(":id")
  @PublicRead()
  @ResponseMessage("Job retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.jobs.one(id);
  }
}
