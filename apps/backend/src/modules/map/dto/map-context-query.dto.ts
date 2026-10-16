import { Transform } from "class-transformer";
import { IsBoolean, IsOptional } from "class-validator";
import { CoordinatesQueryDto } from "../../../common/dto/coordinates-query.dto";

export class MapContextQueryDto extends CoordinatesQueryDto {
  @IsOptional()
  @Transform(({ value }) => parseBoolean(value, true))
  @IsBoolean()
  includeWeather = true;

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value, true))
  @IsBoolean()
  includeCountry = true;

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value, false))
  @IsBoolean()
  includeAirQuality = false;

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value, true))
  @IsBoolean()
  includeNearby = true;
}

function parseBoolean(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return ["true", "1", "yes"].includes(value.toLowerCase());
  }

  return fallback;
}
