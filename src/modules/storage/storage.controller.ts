import { Controller, Get } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { Roles } from "../../common/decorators/roles.decorator";
import { StorageService } from "./storage.service";
import { StorageStatusDto } from "./dto/storage-status.dto";

@ApiTags("storage")
@ApiBearerAuth()
@Roles("ADMIN")
@Controller("storage")
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  /** The documented type is the `data` field of the response envelope. */
  @Get("status")
  @ApiOkResponse({ type: StorageStatusDto })
  status() {
    return this.storage.status();
  }
}
