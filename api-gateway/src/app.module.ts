import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import {  ThrottlerModule } from '@nestjs/throttler';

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
  })
],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
