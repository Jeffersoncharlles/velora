import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { CircuitBreakerModule } from './common/circuit-breaker/circuit-breaker.module';
import { FallbackModule } from './common/fallback/fallback.module';
import { HealthCheckModule } from './common/health/health.module';
import { RetryModule } from './common/retry/retry.module';
import { TimeoutModule } from './common/timeout/timeout.module';
import { AuthModule } from './domain/auth/auth.module';
import { HealthModule } from './domain/health/health.module';
import { ProxyModule } from './domain/proxy/proxy.module';
import { UsersModule } from './domain/users/users.module';
import { CustomThrottlerGuard } from './guards/throttler.guard';
import { LoggingMiddleware } from './middleware/logging/logging.middleware';
import { MiddlewareModule } from './middleware/middleware.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // poder trabalhar com variáveis de ambiente em qualquer lugar da aplicação
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => [
        {
          name: 'short', // Nome do throttler
          ttl: 1000, // 1 segundo
          limit: configService.get<number>('RATE_LIMIT_SHORT', 10), //10 request per minute
        },
        {
          name: 'medium', // Nome do throttler
          ttl: 6000, // 1 minuto
          limit: configService.get<number>('RATE_LIMIT_MEDIUM', 100), //100 request per minute
        },
        {
          name: 'long', // Nome do throttler
          ttl: 900000, // 15 minuto
          limit: configService.get<number>('RATE_LIMIT_LONG', 1000), //1000 request per minute 15 minutes
        },
      ],
      inject: [ConfigService],
    }),
    ProxyModule,
    MiddlewareModule,
    AuthModule,
    HealthCheckModule,
    HealthModule,
    FallbackModule,
    CircuitBreakerModule,
    TimeoutModule,
    RetryModule,
    UsersModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggingMiddleware).forRoutes('*');
    // Aqui você pode adicionar outros middlewares, se necessário
    //pegar todos os requests e passar pelo logging middleware
  }
}
