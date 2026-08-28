import { Module } from '@nestjs/common';
import { HealthCheckService } from './health.service';
import { HttpModule } from '@nestjs/axios';
import { CircuitBreakerModule } from '../circuit-breaker/circuit-breaker.module';



@Module({
  imports: [HttpModule, CircuitBreakerModule],
  providers: [HealthCheckService],
  exports: [HealthCheckService],
})
export class HealthCheckModule {}
