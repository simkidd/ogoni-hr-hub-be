import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { ReportQueryDto } from "./dto/report.dto";
import { ReportsService } from "./reports.service";

@ApiTags("reports")
@Controller("reports")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** The totals on the homepage. */
  @Get("public")
  @PublicRead()
  @ResponseMessage("Totals retrieved.")
  totals() {
    return this.reports.totals();
  }

  /** Open jobs and records waiting for a check are always as of now. */
  @Get("summary")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Report retrieved.")
  summary(@Query() query: ReportQueryDto) {
    return this.reports.summary(query);
  }

  /** How much work is waiting. Each part is null for staff who do not do that work. */
  @Get("waiting")
  @ApiBearerAuth()
  @Roles("ADMIN", "VERIFICATION_OFFICER", "FUNDING_REVIEWER")
  @ResponseMessage("Waiting work retrieved.")
  waiting(@CurrentUser() user: AuthUser) {
    return this.reports.waiting(user);
  }
}
