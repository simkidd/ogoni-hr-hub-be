import { Module } from "@nestjs/common";
import { EmployersModule } from "../employers/employers.module";
import { JobsController } from "./jobs.controller";
import { JobsService } from "./jobs.service";

@Module({
  imports: [EmployersModule],
  controllers: [JobsController],
  providers: [JobsService],
})
export class JobsModule {}
