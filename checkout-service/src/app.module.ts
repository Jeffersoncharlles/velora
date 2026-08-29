import { Module } from '@nestjs/common';
import { EventsModule } from './domain/events/events.module';
import { ConfigModule } from '@nestjs/config';
import { databaseConfig } from './config/database.config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot(databaseConfig),
    EventsModule
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
