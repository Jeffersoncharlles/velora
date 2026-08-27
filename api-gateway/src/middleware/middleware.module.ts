import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggingMiddleware } from './logging/logging.middleware';

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 6000, // 1 minuto
          limit: 100, //100 request per minute
        },
      ],
    }),
  ],
  providers: [LoggingMiddleware],
  exports: [],
})
export class MiddlewareModule {}
