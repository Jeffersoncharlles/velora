import { Module } from '@nestjs/common';
import { EventsModule } from './domain/events/events.module';
import { ConfigModule } from '@nestjs/config';
import { databaseConfig } from './config/database.config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(databaseConfig),
    EventsModule,
  ],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
