import { ApiProperty } from '@nestjs/swagger';

export class PrismaStatusDto {
  @ApiProperty() connected: boolean;
  @ApiProperty() latencyMs: number;
}
