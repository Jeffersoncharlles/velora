import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';
import { databaseConfig } from './config/database.config.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from './domain/events/events.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(databaseConfig),
    EventsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
