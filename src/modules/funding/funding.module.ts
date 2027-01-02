import { Module } from "@nestjs/common";
import { FundingController } from "./funding.controller";
import { FundingService } from "./funding.service";
import { StorageModule } from "../storage/storage.module";

@Module({
  imports: [StorageModule],
  controllers: [FundingController],
  providers: [FundingService],
})
export class FundingModule {}
