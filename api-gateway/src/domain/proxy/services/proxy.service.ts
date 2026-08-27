import  { CircuitBreakerService } from '@/common/circuit-breaker/circuit-breaker.service';
import { serviceConfig } from '@/config/gateway.config';
import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';

import { firstValueFrom } from 'rxjs';


type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
interface UserInfo {
  id: string;
  email: string;
  role: string;
}

@Injectable()
export class ProxyService {
  #nameKey = 'proxy-';
  private readonly logger = new Logger(ProxyService.name);
  constructor(
    private readonly httpService: HttpService,
    private readonly circutBreakerService: CircuitBreakerService,
  ) {}

  async #performOperation(headers: Record<string, string> = {},
    userInfo?: UserInfo,method?: HttpMethod,data?: unknown,url?: string) {
    const enhancedHeaders = {
        ...headers,
        'X-user-id': userInfo?.id || '',
        'X-user-role': userInfo?.role || '',
        'X-user-email': userInfo?.email || '',
      }

      const response = await firstValueFrom(
        this.httpService.request({
          method:method?.toLocaleLowerCase() as HttpMethod ,
          url,
          data,
          headers: enhancedHeaders,
        }),
      );


      return response.data
  }

  async #fallbackOperation(serviceName: string,  url: string) {
    this.logger.error(`Error proxying request to ${serviceName}: ${url}`);
    throw new Error(`Service ${serviceName} is temporarily unavailable. Please try again later.`);
  }

   async proxyRequest(
    serviceName: keyof typeof serviceConfig, 
    method: HttpMethod,
    path: string,
    data?: unknown,
    headers: Record<string, string> = {},
    userInfo?: UserInfo
  ) {
    const service = serviceConfig[serviceName];
    const url = `${service.url}${path}`;

    this.logger.log(`Proxying request to ${url} with method ${method}`);

    return this.circutBreakerService.executeWithCircuitBreaker({
      key: `${this.#nameKey}${serviceName}-${method}-${path}`,
      operation: async () => await this.#performOperation(headers, userInfo, method, data, url),
      fallback: async () => await  this.#fallbackOperation(serviceName,  url),
      options:{
        failureThreshold: 3,
        timeout: 3000,
        resetTimeout: 10000,
      }
    });
    //retorna o resultado da operacao com circuit breaker
    //se a operacao falhar, executa a funcao de fallback

  }

  async getServiceHealth(serviceName: string) {
    try {
      const service = serviceConfig[serviceName as keyof typeof serviceConfig];
      const url = `${service.url}/health`;
      const response = await firstValueFrom(
        this.httpService.get(url,{
          timeout:3000,// Set a timeout of 3 seconds for the health check request
        }),
      );
      return response.data;
    } catch (error) {
      return { status: 'unhealthy', error: error || 'Unknown error' };
    }
  }

  
}
