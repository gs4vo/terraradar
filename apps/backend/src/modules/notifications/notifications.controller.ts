import { Body, Controller, Get, HttpCode, Post, Put } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { EndpointDto, SubscriptionDto } from "./notifications.dto";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get("key")
  async key() {
    return { publicKey: await this.notifications.publicKey() };
  }

  @Put()
  @HttpCode(204)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  subscribe(@Body() body: SubscriptionDto) {
    return this.notifications.subscribe(body);
  }

  @Post("off")
  @HttpCode(204)
  unsubscribe(@Body() { endpoint }: EndpointDto) {
    return this.notifications.unsubscribe(endpoint);
  }
}
