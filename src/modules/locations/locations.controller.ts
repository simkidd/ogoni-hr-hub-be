import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PublicRead } from "../../common/decorators/public-read.decorator";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { LocationsService } from "./locations.service";

@ApiTags("locations")
@Controller("locations")
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Locations retrieved.")
  list() {
    return this.locations.list();
  }
}
