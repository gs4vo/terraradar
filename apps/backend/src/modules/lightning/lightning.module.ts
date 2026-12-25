import { Module } from "@nestjs/common";
import { LightningController } from "./lightning.controller";
import { LightningService } from "./lightning.service";

@Module({ controllers: [LightningController], providers: [LightningService] })
export class LightningModule {}
