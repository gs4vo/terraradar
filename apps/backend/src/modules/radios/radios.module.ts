import { Module } from "@nestjs/common";
import { RadiosController } from "./radios.controller";
import { RadiosService } from "./radios.service";
import { SongsService } from "./songs.service";

@Module({ controllers: [RadiosController], providers: [RadiosService, SongsService] })
export class RadiosModule {}
