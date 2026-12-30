import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AppController } from "./app.controller";
import { isPrivateAddress } from "./common/http/private-address";
import { InfraModule } from "./common/infra.module";
import { AlertsModule } from "./modules/alerts/alerts.module";
import { CamerasModule } from "./modules/cameras/cameras.module";
import { CitiesModule } from "./modules/cities/cities.module";
import { ForecastModule } from "./modules/forecast/forecast.module";
import { GroundModule } from "./modules/ground/ground.module";
import { LightningModule } from "./modules/lightning/lightning.module";
import { NewsModule } from "./modules/news/news.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { PeopleModule } from "./modules/people/people.module";
import { PlanetModule } from "./modules/planet/planet.module";
import { RadiosModule } from "./modules/radios/radios.module";
import { SpaceModule } from "./modules/space/space.module";
import { WorldModule } from "./modules/world/world.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: [".env", "../../.env"] }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
      // Se o proxy não informar o IP do visitante, todos chegam com o mesmo endereço interno:
      // melhor não limitar do que bloquear todo mundo junto.
      skipIf: (context) => isPrivateAddress(context.switchToHttp().getRequest<{ ip?: string }>().ip)
    }),
    InfraModule,
    AlertsModule,
    ForecastModule,
    CitiesModule,
    WorldModule,
    CamerasModule,
    RadiosModule,
    LightningModule,
    PlanetModule,
    SpaceModule,
    GroundModule,
    PeopleModule,
    NewsModule,
    NotificationsModule
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
})
export class AppModule {}
