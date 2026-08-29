import { Module } from '@nestjs/common';
import { EventsModule } from './domain/events/events.module';

@Module({
  imports: [EventsModule],
  controllers: [],
  providers: [],
})
export class AppModule {}
