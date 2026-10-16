import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { BBoxQueryDto } from "../../../common/dto/bbox-query.dto";

export class EventsQueryDto extends BBoxQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days = 30;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit = 200;
}
