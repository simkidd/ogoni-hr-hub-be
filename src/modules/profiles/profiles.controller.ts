import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import {
  DiasporaDetailsDto,
  PersonalDetailsDto,
  WorkDetailsDto,
} from "./dto/profile.dto";
import { ProfilesService } from "./profiles.service";

@ApiTags("profiles")
@ApiBearerAuth()
@Controller("profiles/me")
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get()
  @ResponseMessage("Profile retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.profiles.mine(user.id);
  }

  @Put("personal")
  @ResponseMessage("Personal details saved.")
  personal(@CurrentUser() user: AuthUser, @Body() dto: PersonalDetailsDto) {
    return this.profiles.savePersonal(user.id, dto);
  }

  @Put("work")
  @Roles("ARTISAN", "PROFESSIONAL")
  @ResponseMessage("Work details saved.")
  work(@CurrentUser() user: AuthUser, @Body() dto: WorkDetailsDto) {
    return this.profiles.saveWork(user, dto);
  }

  @Put("diaspora")
  @Roles("DIASPORA")
  @ResponseMessage("Diaspora details saved.")
  diaspora(@CurrentUser() user: AuthUser, @Body() dto: DiasporaDetailsDto) {
    return this.profiles.saveDiaspora(user.id, dto);
  }
}
