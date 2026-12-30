import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { HealthResponseDto } from './dto/health-response.dto';
import { HealthService } from './health.service';

@ApiTags('health') @Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get() @ApiOkResponse({ type: HealthResponseDto })
  check() { return this.health.check(); }
}
