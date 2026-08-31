import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createDatabaseConfig } from './config/database.config.js';
import { AuthModule } from './domain/auth/auth.module.js';
import { HealthModule } from './domain/health/health.module.js';
import { UsersModule } from './domain/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createDatabaseConfig,
    }),
    UsersModule,
    AuthModule,
    HealthModule,
  ],
})
export class AppModule {}
