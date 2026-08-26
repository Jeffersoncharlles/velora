import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ProxyModule } from './proxy/proxy.module';
import { MiddlewareModule } from './middleware/middleware.module';
import { LoggingMiddleware } from './middleware/logging/logging.middleware';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [ConfigModule.forRoot({
    isGlobal: true,// poder trabalhar com variáveis de ambiente em qualquer lugar da aplicação
  }),
  ThrottlerModule.forRoot({
    throttlers: [
      {
        name: 'short', // Nome do throttler
        ttl: 1000,// 1 segundo
        limit: 10, //10 request per minute
      },
      {
        name: 'medium', // Nome do throttler
        ttl:6000,// 1 minuto
        limit: 100, //100 request per minute
      },
      {
        name: 'long', // Nome do throttler
        ttl:900000,// 15 minuto
        limit: 100, //1000 request per minute 15 minutes
      }
    ]
  }),
  ProxyModule,
  MiddlewareModule,
  AuthModule,
],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggingMiddleware).forRoutes('*');
    // Aqui você pode adicionar outros middlewares, se necessário
    //pegar todos os requests e passar pelo logging middleware
  }
}
