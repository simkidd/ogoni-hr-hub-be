import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(private readonly db: PrismaService) {}

  async check(): Promise<HealthResponseDto> {
    const { connected } = await this.db.status();
    return { status: 'ok', database: connected ? 'up' : 'down', timestamp: new Date().toISOString() };
  }
}
