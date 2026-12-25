import { Module } from "@nestjs/common";
import { RadiosController } from "./radios.controller";
import { RadiosService } from "./radios.service";

@Module({ controllers: [RadiosController], providers: [RadiosService] })
export class RadiosModule {}
