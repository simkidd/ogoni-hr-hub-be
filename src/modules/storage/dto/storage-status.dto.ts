import { ApiProperty } from '@nestjs/swagger';

export class StorageStatusDto {
  @ApiProperty() configured: boolean;
  @ApiProperty() bucket: string;
}
