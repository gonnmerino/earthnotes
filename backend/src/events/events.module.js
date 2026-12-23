import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { EventEntity } from './event.entity';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { GoogleCalendarLinkEntity } from './google-calendar/google-calendar-link.entity';
import { GoogleCalendarService } from './google-calendar/google-calendar.service';
import { GoogleCalendarController } from './google-calendar/google-calendar.controller';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([EventEntity, GoogleCalendarLinkEntity])],
  providers: [EventsService, GoogleCalendarService],
  controllers: [EventsController, GoogleCalendarController],
  exports: [EventsService],
})
export class EventsModule {}
