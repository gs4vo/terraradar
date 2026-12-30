import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsBoolean, IsNumber, IsOptional, IsString, IsUrl, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested } from "class-validator";

class KeysDto {
  @Matches(/^[\w-]{80,100}={0,2}$/)
  p256dh!: string;

  @Matches(/^[\w-]{16,32}={0,2}$/)
  auth!: string;
}

class NotificationCityDto {
  @IsString()
  @Length(1, 80)
  name!: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;
}

export class EndpointDto {
  @IsUrl({ protocols: ["https"], require_protocol: true })
  @MaxLength(1000)
  endpoint!: string;
}

export class SubscriptionDto extends EndpointDto {
  @ValidateNested()
  @Type(() => KeysDto)
  keys!: KeysDto;

  @ValidateNested()
  @Type(() => NotificationCityDto)
  city!: NotificationCityDto;

  @IsBoolean()
  rain!: boolean;

  @IsBoolean()
  alerts!: boolean;

  @IsOptional()
  @IsBoolean()
  waves?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID("all", { each: true })
  launches?: string[];
}
