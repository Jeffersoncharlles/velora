import  { HealthCheckService } from '@/common/health/health.service';
import { Injectable } from '@nestjs/common';


@Injectable()
export class HealthService {
  constructor(
    private readonly healthCheckService: HealthCheckService,
  ){}

  

  async #getHealthStatus() {
    const healthChecks = await this.healthCheckService.getAllCachedHealth();

    const results ={
      status: 'HEALTHY', 
      timestamp: new Date().toISOString(),
      gateway:{
        status: 'HEALTHY',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
      },
      services:{}
    }

    let hasUnhealthyServices = false;
    healthChecks.forEach((service) => {
      results.services[service.name] = {
        status: service.status,
        responseTime: service.responseTime,
        lastCheck: service.lastChecked.toISOString(),
        url: service.url,
        ...(service.error && { error: service.error.message }), 
      };
      if (service.status === 'UNHEALTHY') {
        hasUnhealthyServices = true;
      }
    });

    if(hasUnhealthyServices){
      results.status = 'DEGRADED';
    }
    return results;
  }

  async getReadyStatus() {
    const healthStatus = await this.#getHealthStatus(); 

    return {
      status: healthStatus.status === 'HEALTHY' ? 'READY' : 'NOT_READY',
      timestamp: new Date().toISOString(),
    }
  }

  async getLiveStatus() {
    return {
      status: 'ALIVE',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    }
  }
}
