import { serviceConfig } from '@/config/gateway.config';
import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';

import { firstValueFrom } from 'rxjs';


@Injectable()
export class ProxyService {
  private readonly logger = new Logger(ProxyService.name);
  constructor(private readonly httpService: HttpService) {}


   async proxyRequest(
    serviceName: keyof typeof serviceConfig, 
    method: string,
    path: string,
    data?: any,
    headers: any = {},
    userInfo?: any
  ) {
    const service = serviceConfig[serviceName];
    const url = `${service.url}${path}`;

    this.logger.log(`Proxying request to ${url} with method ${method}`);

    try{
      const enhancedHeaders = {
        ...headers,
        'X-user-id': userInfo?.id || '',
        'X-user-role': userInfo?.role || '',
        'X-user-email': userInfo?.email || '',
      }

      

      const response = await firstValueFrom(
        this.httpService.request({
          method:method.toLocaleLowerCase() as any,
          url,
          data,
          headers: enhancedHeaders,
        }),
      );


      return response.data


    }catch (error) {
      this.logger.error(`Error proxying request to ${serviceName}: ${url}`);
      throw error;
    }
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
