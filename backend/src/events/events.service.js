import { Dependencies, Injectable, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Between, IsNull } from 'typeorm';
import { randomUUID } from 'crypto';
import { EventEntity } from './event.entity';
import { GoogleCalendarService } from './google-calendar/google-calendar.service';
import { DEFAULT_DURATION, findFreeSlot, overlapping, toHHMM, toMinutes } from './events.time';

const publicEvent = (event) => ({
  id: event.id,
  title: event.title,
  date: event.date,
  time: event.time,
  period: event.period,
  duration: event.duration_min ?? null,
});

@Injectable()
@Dependencies(getRepositoryToken(EventEntity), GoogleCalendarService)
export class EventsService {
  constructor(eventsRepository, googleCalendar) {
    this.eventsRepository = eventsRepository;
    this.googleCalendar = googleCalendar;
  }

  async createEvent(userId, data, batchId = null) {
    const time = data.time ?? null;
    const period = time ? null : (data.period ?? null);
    const duration = time ? (data.duration ?? null) : null;

    const existing = await this.eventsRepository.findOne({
      where: {
        user: { id: userId },
        title: data.title,
        date: data.date,
        time: time ?? IsNull(),
        period: period ?? IsNull(),
      },
    });
    if (existing) return { event: publicEvent(existing), duplicate: true, overlaps: [] };

    // Eventos con hora que se pisan con este (antes de guardarlo)
    const overlaps = time
      ? overlapping(await this.timedOn(userId, data.date), toMinutes(time), duration ?? DEFAULT_DURATION)
      : [];

    const saved = await this.eventsRepository.save({
      id: randomUUID(),
      title: data.title,
      date: data.date,
      time,
      period,
      duration_min: duration,
      batch_id: batchId,
      user: { id: userId },
    });
    await this.googleCalendar.afterCreate(userId, saved);
    return { event: publicEvent(saved), duplicate: false, overlaps: overlaps.map(publicEvent) };
  }

  async updateEvent(userId, eventId, data) {
    const time = data.time ?? null;
    const result = await this.eventsRepository.update(
      { id: eventId, user: { id: userId } },
      {
        title: data.title,
        date: data.date,
        time,
        period: time ? null : (data.period ?? null),
        duration_min: time ? (data.duration ?? null) : null,
        batch_id: null,
      },
    );
    if (result.affected === 0) throw new NotFoundException({ error: 'Evento no encontrado' });

    const event = await this.eventsRepository.findOne({ where: { id: eventId } });
    await this.googleCalendar.afterUpdate(userId, event);
    return publicEvent(event);
  }

  async eventsBetween(userId, from, to) {
    const events = await this.eventsRepository.find({
      where: { user: { id: userId }, date: Between(from, to) },
      order: { date: 'ASC', time: 'ASC' },
    });
    return events.map(publicEvent);
  }

  // Primer horario libre de esa fecha donde entra la duración pedida, a partir de `from` (HH:MM)
  async freeTime(userId, { date, duration, from }) {
    const slot = findFreeSlot(
      await this.timedOn(userId, date),
      duration,
      from ? toMinutes(from) : 0,
    );
    return slot === null ? null : toHHMM(slot);
  }

  async timedOn(userId, date) {
    return this.eventsRepository.find({
      where: { user: { id: userId }, date, time: Between('00:00', '23:59') },
    });
  }

  async removeEvent(userId, eventId) {
    const event = await this.eventsRepository.findOne({ where: { id: eventId, user: { id: userId } } });
    if (!event) throw new NotFoundException({ error: 'Evento no encontrado' });

    await this.googleCalendar.afterDelete(userId, event);
    await this.eventsRepository.delete({ id: eventId, user: { id: userId } });
    return { delete: true };
  }

  async removeBatch(userId, batchId) {
    const events = await this.eventsRepository.find({ where: { batch_id: batchId, user: { id: userId } } });
    if (events.length === 0) throw new NotFoundException({ error: 'No hay eventos para deshacer' });

    for (const event of events) {
      await this.googleCalendar.afterDelete(userId, event);
    }
    await this.eventsRepository.delete({ batch_id: batchId, user: { id: userId } });
    return { ok: true };
  }
}
