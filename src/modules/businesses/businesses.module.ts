import { Module } from "@nestjs/common";
import { CentresModule } from "../centres/centres.module";
import { VerificationsModule } from "../verifications/verifications.module";
import { BusinessesController } from "./businesses.controller";
import { BusinessesService } from "./businesses.service";

@Module({
  imports: [CentresModule, VerificationsModule],
  controllers: [BusinessesController],
  providers: [BusinessesService],
})
export class BusinessesModule {}
