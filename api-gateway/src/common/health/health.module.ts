import { Module } from '@nestjs/common';
import { HealthCheckService } from './health.service';



@Module({
  imports: [],
  providers: [HealthCheckService],
  exports: [HealthCheckService],
})
export class HealthCheckModule {}
