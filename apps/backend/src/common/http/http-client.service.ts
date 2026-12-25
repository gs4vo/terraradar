import { Injectable, ServiceUnavailableException } from "@nestjs/common";

interface RequestOptions {
  timeoutMs?: number;
  headers?: Record<string, string>;
}

@Injectable()
export class HttpClientService {
  getJson<T>(url: string, options?: RequestOptions): Promise<T> {
    return this.request(url, (response) => response.json() as Promise<T>, options);
  }

  getText(url: string, options?: RequestOptions): Promise<string> {
    return this.request(url, (response) => response.text(), options);
  }

  getBuffer(url: string, options?: RequestOptions): Promise<ArrayBuffer> {
    return this.request(url, (response) => response.arrayBuffer(), options);
  }

  private async request<T>(url: string, read: (response: Response) => Promise<T>, options: RequestOptions = {}): Promise<T> {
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

      return await read(response);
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
