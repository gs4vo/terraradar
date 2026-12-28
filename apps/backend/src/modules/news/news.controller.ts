import { Controller, Get, Header } from "@nestjs/common";
import { NewsService } from "./news.service";

@Controller("news")
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  @Header("Cache-Control", "public, max-age=60")
  getNews() {
    return this.news.getSnapshot();
  }
}
