import  { CircuitBreakerService } from '@/common/circuit-breaker/circuit-breaker.service';
import type { CacheFallbackService } from '@/common/fallback/cache.fallback.service';
import type { DefaultFallbackService } from '@/common/fallback/default.fallback.service';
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
    private readonly defaultfallbackService: DefaultFallbackService,
    private readonly cacheFallbackService: CacheFallbackService,
  ) {}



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

    const fallback = this.#createServiceFallback(serviceName, method, url);

    return this.circutBreakerService.executeWithCircuitBreaker({
      key: `${this.#nameKey}${serviceName}-${method}-${path}`,
      operation: async () => await this.#performOperation(serviceName,headers, userInfo, method, data, url),
      fallback,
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

    async #performOperation(
    serviceName: string, headers: Record<string, string> = {},
    userInfo?: UserInfo,method?: HttpMethod,data?: unknown,url?: string
  ) {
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

        if(method?.toLowerCase() === 'get'){
          this.cacheFallbackService.setCachedData(`${serviceName}-${method}-${url}`, response.data);
        }
        return response.data
    }


   #createServiceFallback(serviceName: string, method:string,url: string) {
    switch(serviceName){
      case 'user':
        if(url.includes('/auth/login')){
          return this.defaultfallbackService.createErrorFallback(serviceName,'Authentication service unavailable');
        }
        return this.defaultfallbackService.createErrorFallback('user','User service unavailable');
      case 'product':
        if(method.toLowerCase() === 'get'){
          return this.cacheFallbackService
          .createCacheFallback(`products-${url}`, {products: [],total: 0, page: 1, limit: 10});
        }
        return this.defaultfallbackService.createErrorFallback('product','Product service unavailable');
      case 'checkout':
      case 'payment':
         return this.defaultfallbackService.createErrorFallback(serviceName,`${serviceName} service unavailable`);  
      default:
        return this.defaultfallbackService
        .createErrorFallback(serviceName,'service unavailable');
    }
  }

}
   
