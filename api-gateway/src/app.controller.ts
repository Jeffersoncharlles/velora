import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ProxyService } from './domain/proxy/services/proxy.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly proxyService: ProxyService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  async healthCheck() {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        users: await this.proxyService.getServiceHealth('users'),
        products: await this.proxyService.getServiceHealth('products'),
        orders: await this.proxyService.getServiceHealth('orders'),
      },
    };
  }
}
