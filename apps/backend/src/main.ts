import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true
  });
  const config = app.get(ConfigService);
  const corsOrigin = config.get<string>("CORS_ORIGIN");

  app.setGlobalPrefix("api");
  app.use(helmet());
  app.enableCors({
    origin: corsOrigin ? corsOrigin.split(",").map((origin) => origin.trim()) : true
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true
    })
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const port = Number(config.get<string>("PORT") ?? config.get<string>("BACKEND_PORT") ?? 3000);
  await app.listen(port, "0.0.0.0");
}

void bootstrap();
