import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { SaveItemDto } from "./dto/saved-item.dto";
import { SavedItemsService } from "./saved-items.service";

@ApiTags("saved items")
@ApiBearerAuth()
@Controller("saved-items")
export class SavedItemsController {
  constructor(private readonly saved: SavedItemsService) {}

  @Get()
  @ResponseMessage("Saved items retrieved.")
  list(@CurrentUser() user: AuthUser) {
    return this.saved.list(user.id);
  }

  /** Saving the same thing twice is fine. */
  @Post()
  @ResponseMessage("Saved.")
  save(@CurrentUser() user: AuthUser, @Body() dto: SaveItemDto) {
    return this.saved.save(user.id, dto);
  }

  @Delete(":id")
  @ResponseMessage("Removed from saved items.")
  remove(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.saved.remove(user.id, id);
  }
}
