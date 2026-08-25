import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import {  ThrottlerModule } from '@nestjs/throttler';
import { ProxyModule } from './proxy/proxy.module';
import { MiddlewareModule } from './middleware/middleware.module';
import { LoggingMiddleware } from './middleware/logging/logging.middleware';

@Module({
  imports: [ConfigModule.forRoot({
    isGlobal: true,// poder trabalhar com variáveis de ambiente em qualquer lugar da aplicação
  }),
  ThrottlerModule.forRoot({
    throttlers: [
      {
        ttl:6000,// 1 minuto
        limit: 100, //100 request per minute
      }
    ]
  }),
  ProxyModule,
  MiddlewareModule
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
