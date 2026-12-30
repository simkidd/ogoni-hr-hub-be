import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleResponseDto } from './dto/role-response.dto';
import { RolesService } from './roles.service';

@ApiTags('roles') @ApiBearerAuth() @Roles('ADMIN')
@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}
  @Get() @ResponseMessage('Roles retrieved.') @ApiOkResponse({ type: [RoleResponseDto] }) list() { return this.roles.list(); }
}
