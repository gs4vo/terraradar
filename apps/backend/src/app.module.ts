import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { AirQualityModule } from "./modules/air-quality/air-quality.module";
import { CountryModule } from "./modules/country/country.module";
import { EarthquakeModule } from "./modules/earthquake/earthquake.module";
import { EventsModule } from "./modules/events/events.module";
import { FireModule } from "./modules/fire/fire.module";
import { FlightModule } from "./modules/flight/flight.module";
import { MapModule } from "./modules/map/map.module";
import { MaritimeModule } from "./modules/maritime/maritime.module";
import { NaturalEventsModule } from "./modules/natural-events/natural-events.module";
import { SatelliteModule } from "./modules/satellite/satellite.module";
import { SearchModule } from "./modules/search/search.module";
import { TrafficModule } from "./modules/traffic/traffic.module";
import { WeatherModule } from "./modules/weather/weather.module";
import { InfraModule } from "./common/infra.module";
import { AppController } from "./app.controller";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"]
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 180
      }
    ]),
    InfraModule,
    WeatherModule,
    EarthquakeModule,
    CountryModule,
    EventsModule,
    SearchModule,
    MapModule,
    FireModule,
    FlightModule,
    SatelliteModule,
    AirQualityModule,
    TrafficModule,
    MaritimeModule,
    NaturalEventsModule
  ],
  controllers: [AppController]
})
export class AppModule {}
