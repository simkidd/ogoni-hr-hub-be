import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { CentresModule } from "../centres/centres.module";
import { PeopleController } from "./people.controller";
import { PeopleService } from "./people.service";

@Module({
  imports: [AuthModule, CentresModule],
  controllers: [PeopleController],
  providers: [PeopleService],
})
export class PeopleModule {}
