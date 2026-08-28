import { HealthCheckService } from '@/common/health/health.service';
import { Controller, Get, Param } from '@nestjs/common';
import { HealthService } from './health.service';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

@Controller('health')
export class HealthController {
  constructor(
    private readonly healthService: HealthService,
    private readonly healtcheckService: HealthCheckService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the health status of all services' })
  @ApiResponse({ status: 200, description: 'Gateway health status' })
  async getHealthStatus() {
    return {
      status: 'OK',
      timestamp: new Date().toDateString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.env.npm_package_version || '1.0.0',
    };
  }

  @Get('services')
  @ApiOperation({ summary: 'Get the health status of all services' })
  @ApiResponse({ status: 200, description: 'Services health status' })
  async getServicesHealthStatus() {
    const services = await this.healtcheckService.getAllCachedHealth();
    const overallStatus = services.every((service) => service.status === 'HEALTHY')
      ? 'HEALTHY'
      : services.some((service) => service.status === 'UNHEALTHY')
        ? 'DEGRADED'
        : 'UNHEALTHY';

    return {
      overallStatus,
      timestamp: new Date().toISOString(),
      services,
      summary: {
        total: services.length,
        healthy: services.filter((service) => service.status === 'HEALTHY').length,
        unhealthy: services.filter((service) => service.status === 'UNHEALTHY').length,
        degraded: services.filter((service) => service.status === 'DEGRADED').length,
      },
    };
  }

  @Get('services/:serviceName')
  @ApiOperation({ summary: 'Get the health status of a specific service' })
  @ApiResponse({ status: 200, description: 'Service health status' })
  async getServiceHealthStatus(@Param('serviceName') serviceName: string) {
    const cachedHealth = this.healtcheckService.getCachedHealth(serviceName);
    if (!cachedHealth) {
      return {
        status: 'UNKNOWN',
        message: `No health information available for service ${serviceName}`,
        timestamp: new Date().toISOString(),
      };
    }
    return cachedHealth;
  }

  @Get('ready')
  @ApiOperation({ summary: 'Get readiness status' })
  @ApiResponse({ status: 200, description: 'Readiness status retrived successfully' })
  async getReady() {
    return this.healthService.getReadyStatus();
  }

  @Get('live')
  @ApiOperation({ summary: 'Get liveness status' })
  @ApiResponse({ status: 200, description: 'Liveness status retrived successfully' })
  async getLive() {
    return this.healthService.getLiveStatus();
  }
}
