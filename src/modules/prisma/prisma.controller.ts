import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { PrismaService } from './prisma.service';
import { PrismaStatusDto } from './dto/prisma-status.dto';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('database')
@Public()
@Controller('database')
export class PrismaController {
  constructor(private readonly prisma: PrismaService) {}

  /** The documented type is the `data` field of the response envelope. */
  @Get('status') @ApiOkResponse({ type: PrismaStatusDto })
  status() { return this.prisma.status(); }
}
