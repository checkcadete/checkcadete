import { CACHE_TTL_METADATA, CacheInterceptor } from '@nestjs/cache-manager';
import { ExecutionContext, Injectable, CallHandler } from '@nestjs/common';
import { Observable, tap, of } from 'rxjs';

@Injectable()
export class HttpCacheInterceptor extends CacheInterceptor {
  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const startTime = Date.now();
    const http = context.switchToHttp(); // Obtém o objeto de contexto HTTP a partir do contexto de execução, permitindo acessar a requisição e a resposta HTTP.
    const response = http.getResponse(); // Obtém o objeto de resposta HTTP a partir do contexto HTTP, permitindo definir cabeçalhos e enviar a resposta de volta ao cliente.
    const key = await this.trackBy(context); // Gera a chave de cache com base na URL da requisição e no ID do usuário (ou 'anonymous' se não houver usuário autenticado). Essa chave será usada para armazenar e recuperar a resposta em cache.

    // 1. Tenta buscar o valor no cache do Redis antes de executar o Controller
    if (key) {
      const cachedResponse = await this.cacheManager.get(key);
      if (cachedResponse !== undefined && cachedResponse !== null) {
        const responseTime = Date.now() - startTime;

        // Define os Headers informando que deu CACHE HIT
        response.setHeader('X-Cache', 'HIT');
        response.setHeader('X-Response-Time', `${responseTime}ms`);

        // Retorna a resposta em cache usando 'of()' do RxJS (mais limpo e seguro)
        return of(cachedResponse);
      }
    }

    // 2. Se não encontrou (CACHE MISS), executa a rota e salva a resposta
    response.setHeader('X-Cache', 'MISS');

    return next.handle().pipe(
      tap((data) => {
        const responseTime = Date.now() - startTime;
        response.setHeader('X-Response-Time', `${responseTime}ms`);

        // 💡 O PONTO CHAVE: Salvar a resposta no Cache quando for MISS!
        if (key && data !== undefined) {
          // TTL definido com @CacheTTL na rota (ou no controller); senão usa o padrão (60s).
          // O @CacheTTL grava em CACHE_TTL_METADATA — ler 'ttl' ignorava sempre o valor configurado.
          const ttl =
            this.reflector.getAllAndOverride<number | undefined>(
              CACHE_TTL_METADATA,
              [context.getHandler(), context.getClass()],
            ) ?? 60000;

          // Grava a resposta no Redis / Memória
          void this.cacheManager.set(key, data, ttl);
        }
      }),
    );
  }

  trackBy(
    context: ExecutionContext,
  ): string | undefined | null | Promise<string | undefined | null> {
    const request = context.switchToHttp().getRequest(); // Obtém o objecto de requisição HTTP a partir do contexto de execução
    const { httpAdapter } = this.httpAdapterHost; // Obtém o adaptador HTTP usado pelo NestJS para lidar com requisições e respostas. O adaptador é responsável por fornecer métodos para interagir com a requisição, como obter a URL da requisição e o método HTTP (GET, POST, etc.).

    const isHttp = Boolean(
      httpAdapter && typeof httpAdapter.getRequestMethod === 'function',
    );
    if (!isHttp) {
      // Verifica se o adaptador HTTP está presente e se possui o método getRequestMethod. Se não estiver presente, significa que a requisição não é HTTP (por exemplo, pode ser WebSocket ou outro tipo de transporte), então delega para o comportamento padrão do CacheInterceptor.
      return super.trackBy(context);
    }

    // Apenas requisições GET devem ser cacheadas
    if (request.method !== 'GET') {
      return undefined;
    }

    const userId = request.user?.id || 'anonymous';
    const url = httpAdapter.getRequestUrl(request);

    // Combina a URL (que já inclui a rota e query params) com o ID do usuário
    // Resultado: /events?page=1&limit=10-user_123
    return `${url}-user_${userId}`;
  }
}
