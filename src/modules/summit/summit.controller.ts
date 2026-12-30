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
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  ClassifyDto,
  ImportSummitDto,
  ListSummitQueryDto,
  ResolveDuplicateDto,
} from "./dto/summit.dto";
import { SummitService } from "./summit.service";

@ApiTags("summit")
@ApiBearerAuth()
@Roles("ADMIN")
@Controller("summit")
export class SummitController {
  constructor(private readonly summit: SummitService) {}

  @Get("records")
  @ResponseMessage("Summit records retrieved.")
  list(@Query() query: ListSummitQueryDto) {
    return this.summit.list(query);
  }

  @Get("summary")
  @ResponseMessage("Summit totals retrieved.")
  summary() {
    return this.summit.summary();
  }

  /** Importing the same rows again changes nothing. */
  @Post("import")
  @ResponseMessage("Rows imported.")
  import(@CurrentUser() user: AuthUser, @Body() dto: ImportSummitDto) {
    return this.summit.import(user.id, dto);
  }

  @Patch("records/:id")
  @ResponseMessage("Record classified.")
  classify(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ClassifyDto) {
    return this.summit.classify(id, dto);
  }

  @Post("records/:id/resolve")
  @HttpCode(200)
  @ResponseMessage("Duplicate resolved.")
  resolve(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ResolveDuplicateDto,
  ) {
    return this.summit.resolve(user.id, id, dto);
  }
}
