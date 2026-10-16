import { Injectable, ServiceUnavailableException } from "@nestjs/common";

interface RequestOptions {
  timeoutMs?: number;
  headers?: Record<string, string>;
}

@Injectable()
export class HttpClientService {
  async getJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: options.headers
      });

      if (!response.ok) {
        throw new ServiceUnavailableException(
          `A fonte externa retornou o código ${response.status} para ${new URL(url).hostname}`
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : "Erro desconhecido na fonte de dados";
      throw new ServiceUnavailableException(`Fonte externa indisponível: ${message}`);
    } finally {
      clearTimeout(timeout);
    }
  }
}
