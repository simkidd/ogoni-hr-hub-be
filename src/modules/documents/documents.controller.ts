import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiConsumes, ApiTags } from "@nestjs/swagger";
import { ResponseMessage } from "../../common/decorators/response-message.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../../common/types/auth-user.type";
import { DocumentsService, type UploadedDocument } from "./documents.service";
import { ReviewDocumentDto, UploadDocumentDto } from "./dto/document.dto";

@ApiTags("documents")
@ApiBearerAuth()
@Controller("documents")
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get("mine")
  @ResponseMessage("Documents retrieved.")
  mine(@CurrentUser() user: AuthUser) {
    return this.documents.mine(user.id);
  }

  /** Send the file in a form field named "file". PDF, JPG or PNG, up to 5 MB. */
  @Post()
  @ApiConsumes("multipart/form-data")
  @ResponseMessage("Document uploaded.")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file?: UploadedDocument,
  ) {
    if (!file) throw new BadRequestException("Choose a file to upload.");
    return this.documents.upload(user.id, dto, file);
  }

  /** A link that works for five minutes. */
  @Get(":id/link")
  @ResponseMessage("Document link created.")
  link(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.documents.link(user, id);
  }

  @Post(":id/review")
  @HttpCode(200)
  @Roles("ADMIN", "VERIFICATION_OFFICER")
  @ResponseMessage("Document reviewed.")
  review(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ReviewDocumentDto,
  ) {
    return this.documents.review(user.id, id, dto);
  }

  @Delete(":id")
  @ResponseMessage("Document deleted.")
  remove(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.documents.remove(user.id, id);
  }
}
