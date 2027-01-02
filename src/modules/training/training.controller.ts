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
  ApplyTrainingDto,
  DecideTrainingDto,
  SaveTrainingDto,
} from "./dto/training.dto";
import { TrainingService } from "./training.service";

@ApiTags("training")
@Controller("training")
export class TrainingController {
  constructor(private readonly training: TrainingService) {}

  @Get()
  @PublicRead()
  @ResponseMessage("Training retrieved.")
  list(@Query() query: PageQueryDto) {
    return this.training.list(query);
  }

  @Get("manage")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Training retrieved.")
  manage() {
    return this.training.manage();
  }

  @Get("applications/mine")
  @ApiBearerAuth()
  @ResponseMessage("Your applications retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.training.mine(user.id);
  }

  @Post("applications/:id/withdraw")
  @HttpCode(200)
  @ApiBearerAuth()
  @ResponseMessage("Application withdrawn.")
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.training.withdraw(user.id, id);
  }

  @Post("applications/:id/decision")
  @HttpCode(200)
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Application updated.")
  decide(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: DecideTrainingDto,
  ) {
    return this.training.decide(user.id, id, dto);
  }

  @Post()
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Training added.")
  add(@CurrentUser() user: AuthUser, @Body() dto: SaveTrainingDto) {
    return this.training.add(user.id, dto);
  }

  @Put(":id")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Training updated.")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SaveTrainingDto,
  ) {
    return this.training.update(user.id, id, dto);
  }

  @Get(":id/applications")
  @ApiBearerAuth()
  @Roles("ADMIN")
  @ResponseMessage("Applications retrieved.")
  applicants(
    @Param("id", ParseUUIDPipe) id: string,
    @Query() query: ApplicantsQueryDto,
  ) {
    return this.training.applicants(id, query);
  }

  @Post(":id/applications")
  @ApiBearerAuth()
  @Roles("ARTISAN", "PROFESSIONAL", "ENTREPRENEUR")
  @ResponseMessage("Application sent.")
  apply(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ApplyTrainingDto,
  ) {
    return this.training.apply(user.id, id, dto);
  }

  @Get(":id")
  @PublicRead()
  @ResponseMessage("Training retrieved.")
  one(@Param("id", ParseUUIDPipe) id: string) {
    return this.training.one(id);
  }
}
