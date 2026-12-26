import { Body, Controller, Get, Header, HttpCode, Post, Put, Query } from "@nestjs/common";
import { IsBoolean, IsNumber, Matches, Max, Min } from "class-validator";
import { CoordinatesQueryDto } from "../../common/dto/coordinates-query.dto";
import { PeopleService } from "./people.service";

class TokenDto {
  /** Sorteado pelo aparelho: não diz quem é. */
  @Matches(/^[\w-]{20,64}$/)
  token!: string;
}

class ArriveDto extends TokenDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;
}

class RainDto extends ArriveDto {
  @IsBoolean()
  raining!: boolean;
}

class WaveDto extends TokenDto {
  @Matches(/^[0-9a-f]{16}$/)
  to!: string;
}

@Controller("people")
export class PeopleController {
  constructor(private readonly people: PeopleService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  look() {
    return this.people.look();
  }

  @Put()
  arrive(@Body() { token, latitude, longitude }: ArriveDto) {
    return this.people.arrive(token, latitude, longitude);
  }

  @Post("off")
  @HttpCode(204)
  leave(@Body() { token }: TokenDto): void {
    this.people.leave(token);
  }

  @Post("wave")
  @HttpCode(200)
  wave(@Body() { token, to }: WaveDto) {
    return this.people.wave(token, to);
  }

  @Get("rain")
  @Header("Cache-Control", "no-store")
  rain() {
    return this.people.rainNow();
  }

  @Get("rain/near")
  @Header("Cache-Control", "no-store")
  rainNear(@Query() { lat, lon }: CoordinatesQueryDto) {
    return this.people.rainNear(lat, lon);
  }

  @Put("rain")
  tellRain(@Body() { token, latitude, longitude, raining }: RainDto) {
    this.people.tellRain(token, latitude, longitude, raining);
    return this.people.rainNear(latitude, longitude);
  }
}
