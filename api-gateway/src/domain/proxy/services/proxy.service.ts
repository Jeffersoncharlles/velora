import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { CircuitBreakerService } from '@/common/circuit-breaker/circuit-breaker.service';
import { CacheFallbackService } from '@/common/fallback/cache.fallback.service';
import { DefaultFallbackService } from '@/common/fallback/default.fallback.service';
import { RetryService } from '@/common/retry/retry.service';
import { TimeoutService } from '@/common/timeout/timeout.service';
import { serviceConfig } from '@/config/gateway.config';
import { ProxyServiceNameCase } from './proxy.interface';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
interface UserInfo {
  id: string;
  email: string;
  role: string;
}

export interface ProxyResponse {
  data: unknown;
  status: number;
}

@Injectable()
export class ProxyService {
  #nameKey = 'proxy-';
  private readonly logger = new Logger(ProxyService.name);
  constructor(
    private readonly httpService: HttpService,
    private readonly circutBreakerService: CircuitBreakerService,
    private readonly defaultfallbackService: DefaultFallbackService,
    private readonly cacheFallbackService: CacheFallbackService,
    private readonly retryService: RetryService,
    private readonly timeoutService: TimeoutService,
  ) {}

  async proxyRequest(
    serviceName: keyof typeof serviceConfig,
    method: HttpMethod,
    path: string,
    data?: unknown,
    headers: Record<string, string> = {},
    userInfo?: UserInfo,
  ): Promise<ProxyResponse> {
    const service = serviceConfig[serviceName];
    const url = `${service.url}${path}`;

    this.logger.log(`Proxying request to ${url} with method ${method}`);

    const fallback = async (): Promise<ProxyResponse> => ({
      data: await this.#createServiceFallback(serviceName, method, url)(),
      status: 503,
    });

    //retorna o resultado da operacao com circuit breaker
    //se a operacao falhar, executa a funcao de fallback
    //camada 1: Circuit Breaker
    return this.circutBreakerService.executeWithCircuitBreaker({
      key: `${this.#nameKey}${serviceName}-${method}-${path}`,
      operation: async () => {
        //Camada 2: Retry
        return await this.retryService.executeWithExponentialBackoff(
          //Camada 3: Timeout
          async () =>
            await this.timeoutService.executeWithCustomTimeout(
              // OPERATION
              async () => await this.#performOperation(serviceName, headers, userInfo, method, data, url),
              service.timeout, //timeout from service config
            ),
          4, //maxRetries
        );
      },
      fallback,
      options: {
        failureThreshold: 3,
        timeout: 3000,
        resetTimeout: 10000,
      },
    });
  }

  async #performOperation(
    serviceName: string,
    headers: Record<string, string> = {},
    userInfo?: UserInfo,
    method?: HttpMethod,
    data?: unknown,
    url?: string,
  ): Promise<ProxyResponse> {
    const enhancedHeaders = {
      ...headers,
      'X-user-id': userInfo?.id || '',
      'X-user-role': userInfo?.role || '',
      'X-user-email': userInfo?.email || '',
    };
    //pega os headers originais e adiciona informações do usuário,
    // como ID, função e email, para serem enviados na requisição ao serviço de destino.

    const response = await firstValueFrom(
      this.httpService.request({
        method: method?.toLocaleLowerCase() as HttpMethod,
        url,
        data,
        headers: enhancedHeaders,
        // Application errors must preserve the status returned by the upstream.
        validateStatus: () => true,
      }),
      // faz a requisição HTTP para o serviço de destino usando o método,
      // URL, dados e cabeçalhos fornecidos, e aguarda a resposta.
    );

    if (method?.toLowerCase() === 'get') {
      //se o método for GET, armazena a resposta em cache para futuras requisições
      this.cacheFallbackService.setCachedData(`${serviceName}-${method}-${url}`, response.data);
    }
    return { data: response.data, status: response.status };
    //retorna os dados da resposta da requisição HTTP ao serviço de destino.
  }

  #createServiceFallback(serviceName: string, method: string, url: string) {
    switch (serviceName) {
      case ProxyServiceNameCase.user:
        if (url.includes('/auth/login')) {
          return this.defaultfallbackService.createErrorFallback(serviceName, 'Authentication service unavailable');
        }
        return this.defaultfallbackService.createErrorFallback('user', 'User service unavailable');
      case ProxyServiceNameCase.product:
        if (method.toLowerCase() === 'get') {
          return this.cacheFallbackService.createCacheFallback(`products-${url}`, {
            products: [],
            total: 0,
            page: 1,
            limit: 10,
          });
        }
        return this.defaultfallbackService.createErrorFallback('product', 'Product service unavailable');
      case ProxyServiceNameCase.checkout:
      case ProxyServiceNameCase.payment:
        return this.defaultfallbackService.createErrorFallback(serviceName, `${serviceName} service unavailable`);
      default:
        return this.defaultfallbackService.createErrorFallback(serviceName, 'service unavailable');
    }
  }
}
