import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { AuditService } from "./audit.service";
import { ListAuditQueryDto } from "./dto/audit.dto";

@ApiTags("audit")
@ApiBearerAuth()
@Roles("ADMIN")
@Controller("audit")
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ResponseMessage("Audit log retrieved.")
  list(@Query() query: ListAuditQueryDto) {
    return this.audit.list(query);
  }
}
