import { z } from 'zod';
import { isIsoDate } from '../events/events.dates';
import { DEFAULT_DURATION, DURATION_STEP, MAX_DURATION, toHHMM, toMinutes } from '../events/events.time';
import { errorResult, guarded, textResult } from './mcp.tools';

const dateSchema = z.string().refine(isIsoDate, 'Fecha inválida, usá el formato YYYY-MM-DD');
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida, usá HH:MM');
const durationSchema = z
  .number()
  .int()
  .min(DURATION_STEP)
  .max(MAX_DURATION)
  .multipleOf(DURATION_STEP, 'La duración debe ser múltiplo de 15 minutos');
const SHORT_DATE = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const shortDate = (date) => SHORT_DATE.format(new Date(`${date}T12:00:00Z`)).replace('.', '');

// "10:00–12:00" si hay duración y no cruza la medianoche; si no, solo la hora
const rangeOf = (event) => {
  if (!event.time) return event.period ?? null;
  const end = toMinutes(event.time) + (event.duration ?? DEFAULT_DURATION);
  return event.duration && end < 1440 ? `${event.time}–${toHHMM(end)}` : event.time;
};

export function registerEventTools(server, userId, eventsService, context = {}) {
  const batchId = context.batchId ?? null;
  const notify = context.onChange ?? (() => {});

  server.registerTool(
    'create_event',
    {
      description:
        'Agrega un evento al calendario del usuario. Usala cuando el mensaje mencione algo con fecha o momento (un turno, una salida, un compromiso, un cumpleaños). Calculá la fecha real (YYYY-MM-DD) a partir de la fecha de hoy. Si dijo una hora exacta poné time (HH:MM, 24 h) y, si dijo cuánto dura, duration en minutos (ej: 120 para 2 horas); si solo dijo un momento como "a la tarde" poné period; si no dijo ninguno, dejá ambos vacíos. Si el evento no tiene hora y el usuario necesita tiempo para hacerlo, buscá primero un hueco con find_free_time. No la uses para cosas sin fecha. La respuesta trae overlaps con los eventos que se pisan con este: si hay alguno, avisalo en el resumen.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Qué es el evento, con las palabras del usuario'),
        date: dateSchema.describe('Fecha en formato YYYY-MM-DD'),
        time: timeSchema.optional().describe('Hora exacta HH:MM en 24 h, solo si el usuario la dijo'),
        duration: durationSchema.optional().describe('Duración en minutos (múltiplo de 15), solo con time'),
        period: z.enum(['mañana', 'tarde', 'noche']).optional().describe('Momento del día, solo si no hay hora exacta'),
      },
    },
    guarded(async ({ title, date, time, duration, period }) => {
      const { event, duplicate, overlaps } = await eventsService.createEvent(
        userId,
        { title, date, time, duration: time ? duration : undefined, period },
        batchId,
      );
      if (!duplicate) {
        const when = rangeOf(event);
        notify({ type: 'event', text: `${shortDate(event.date)}${when ? ` · ${when}` : ''} — ${event.title}` });
      }
      return textResult({
        ok: true,
        duplicate,
        event,
        overlaps: overlaps.map((other) => ({ title: other.title, date: other.date, when: rangeOf(other) })),
      });
    }),
  );

  server.registerTool(
    'find_free_time',
    {
      description:
        'Busca el primer horario libre de un día para un bloque de la duración pedida, sin pisar eventos con hora. Usala cuando el usuario quiere hacer algo que necesita tiempo (ej: "tengo que estudiar 1 hora hoy") y no dijo a qué hora: después creá el evento con create_event usando la hora que devuelve. Si el día es hoy, poné from con la hora actual. Si no hay hueco devuelve start null.',
      inputSchema: {
        date: dateSchema.describe('Día en formato YYYY-MM-DD'),
        duration: durationSchema.describe('Cuánto dura lo que hay que hacer, en minutos (múltiplo de 15)'),
        from: timeSchema.optional().describe('Buscar desde esta hora HH:MM; si no se indica, desde las 00:00'),
      },
      annotations: { readOnlyHint: true },
    },
    guarded(async ({ date, duration, from }) => {
      const start = await eventsService.freeTime(userId, { date, duration, from });
      return textResult({ date, duration, start });
    }),
  );

  server.registerTool(
    'list_events',
    {
      description:
        'Lista los eventos del calendario del usuario entre dos fechas (inclusive). Usala para ver si un evento ya existe antes de crearlo o para responder qué tiene agendado.',
      inputSchema: {
        from: dateSchema.describe('Desde, YYYY-MM-DD'),
        to: dateSchema.describe('Hasta, YYYY-MM-DD'),
      },
      annotations: { readOnlyHint: true },
    },
    guarded(async ({ from, to }) => {
      if (from > to) return errorResult('from no puede ser posterior a to');
      return textResult(await eventsService.eventsBetween(userId, from, to));
    }),
  );
}
