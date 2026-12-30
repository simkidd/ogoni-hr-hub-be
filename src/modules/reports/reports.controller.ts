import { Controller, Get } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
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

  @Get("summary")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Report retrieved.")
  summary() {
    return this.reports.summary();
  }
}
