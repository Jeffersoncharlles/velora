import { Module } from '@nestjs/common';
import { HealthService } from './health.service';
import { CircuitBreakerModule } from '../circuit-breaker/circuit-breaker.module';
import { HttpModule } from '@nestjs/axios';


@Module({
  imports: [HttpModule, CircuitBreakerModule],
  providers: [HealthService],
  exports: [HealthService],
})
export class HealthModule {}
