import { Module } from "@nestjs/common";
import { VerificationsModule } from "../verifications/verifications.module";
import { EmployersController } from "./employers.controller";
import { EmployersService } from "./employers.service";

@Module({
  imports: [VerificationsModule],
  controllers: [EmployersController],
  providers: [EmployersService],
  exports: [EmployersService],
})
export class EmployersModule {}
