import { ApiProperty } from "@nestjs/swagger";

export class HealthResponseDto {
  @ApiProperty()
  status: "ok";

  @ApiProperty({ enum: ["up", "down"] })
  database: "up" | "down";
  
  @ApiProperty()
  timestamp: string;
}
