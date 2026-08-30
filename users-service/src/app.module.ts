import { Module } from '@nestjs/common';
import { AppController } from '@src/app.controller.js';
import { AppService } from './app.service.js';


@Module({
  imports: [],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
