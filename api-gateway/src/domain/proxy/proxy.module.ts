import { Module } from '@nestjs/common';
import { ProxyService } from './services/proxy.service';
import { HttpModule } from '@nestjs/axios';
import { CircuitBreakerModule } from '@/common/circuit-breaker/circuit-breaker.module';
import { FallbackModule } from '@/common/fallback/fallback.module';
import { TimeoutModule } from '@/common/timeout/timeout.module';
import { RetryModule } from '@/common/retry/retry.module';

@Module({
  imports: [
    HttpModule, 
    CircuitBreakerModule, 
    FallbackModule, 
    RetryModule, 
    TimeoutModule
  ],
  providers: [ProxyService],
  exports: [ProxyService],
})
export class ProxyModule {}
