import { Controller, Get, Header, Query } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsNumber, Matches, Min } from "class-validator";
import { GroundService } from "./ground.service";

class TraceQueryDto {
  @Matches(/^[A-Z]{2}\.[A-Z0-9]{2,5}$/)
  station!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  since!: number;
}

@Controller("ground")
export class GroundController {
  constructor(private readonly ground: GroundService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  stations() {
    return this.ground.stations();
  }

  @Get("trace")
  @Header("Cache-Control", "no-store")
  trace(@Query() { station, since }: TraceQueryDto) {
    return this.ground.trace(station, since);
  }
}
