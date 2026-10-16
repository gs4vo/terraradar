import { IsIn, IsOptional } from "class-validator";
import { BBoxQueryDto } from "../../../common/dto/bbox-query.dto";
import { EarthquakeMagnitudeFilter, EarthquakePeriod } from "../earthquake.types";

export class EarthquakeQueryDto extends BBoxQueryDto {
  @IsOptional()
  @IsIn(["all", "2", "4", "5", "6"])
  magnitude: EarthquakeMagnitudeFilter = "all";

  @IsOptional()
  @IsIn(["hour", "24h", "7d", "30d"])
  period: EarthquakePeriod = "24h";
}
