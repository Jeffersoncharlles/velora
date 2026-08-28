import { Injectable, Logger } from '@nestjs/common';
import type { ServiceHealth } from './health.interface';
import { HttpService } from '@nestjs/axios';
import { CircuitBreakerService } from '../circuit-breaker/circuit-breaker.service';
import { serviceConfig } from '@/config/gateway.config';
import { firstValueFrom, timeout } from 'rxjs';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly healthCache: Map<string, ServiceHealth> = new Map();
  
  constructor(
    private readonly httpService: HttpService,
    private readonly circuitBreakerService: CircuitBreakerService 
  ){}
  
  async checkServiceHealth(serviceName: keyof typeof serviceConfig): Promise<ServiceHealth> {

    const service = serviceConfig[serviceName];
    const startTime = Date.now();

    try {
      await this.circuitBreakerService.executeWithCircuitBreaker({
        operation: async () => {
          const response = await firstValueFrom(
            this.httpService.get(`${service.url}/health`, { timeout: service.timeout }).pipe(timeout(service.timeout))
          );
          return response.data;
        },
        fallback: async () => {
        throw new Error(`Service ${serviceName} is unavailable`);
        },
        key: `health-${serviceName}`,
        options: {
          failureThreshold: 5,
          timeout: 60000,
          resetTimeout: 30000,
        }}
      ); 

      const responseTime = Date.now() - startTime;
      const  serviceHealth: ServiceHealth = {
        name: serviceName,
        url: service.url,
        status: 'HEALTHY',
        responseTime,
        lastChecked: new Date(),
      };

      this.healthCache.set(serviceName, serviceHealth);

      return serviceHealth;
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      const serviceHealth: ServiceHealth = {
        name: serviceName,
        url: service.url,
        status: 'UNHEALTHY',
        responseTime,
        lastChecked: new Date(),
        error: error as Error,
      };

      this.healthCache.set(serviceName, serviceHealth);

      this.logger.error(`Health check failed for service ${serviceName}: ${error}`);
      return serviceHealth;
    }
  }

  async getCheckedAllServicesHealth(): Promise<ServiceHealth[]> {
    
    const services = Object.keys(serviceConfig) as (keyof typeof serviceConfig)[];
    const healthChecks = await Promise.allSettled(
      services.map(serviceName => this.checkServiceHealth(serviceName))
    );//allSettled espera todos terminar, no importa si alguno falla, devuelve un array de resultados con estado fulfilled o rejected

    return healthChecks.map((result, index) => {
      if (result.status === 'fulfilled') {
        // Se a foi resolvida correctamente, devolvemos o valor resultante
        return result.value;
      } else {
        // Se a foi rejeitada, devolvemos o valor do cache
        return {
          name: services[index],
          url: serviceConfig[services[index]].url,
          status: 'UNHEALTHY',
          responseTime: 0,
          lastChecked: new Date(),
          error: result.reason.message || 'Unknown error',
        }
      }
    });
  }

  getCachedHealth(serviceName: keyof typeof serviceConfig): ServiceHealth | undefined {
    return this.healthCache.get(serviceName);
  }

  getAllCachedHealth(): ServiceHealth[] {
    return Array.from(this.healthCache.values());
  }
}
