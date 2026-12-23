import { z } from 'zod';
import { isIsoDate } from './events.dates';
import { DURATION_STEP, MAX_DURATION } from './events.time';

export const EVENT_PERIODS = ['mañana', 'tarde', 'noche'];

export const eventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  date: z.string().refine(isIsoDate, 'Fecha inválida'),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida')
    .nullish(),
  // Duración en minutos, solo con hora (ej: 60, 120)
  duration: z
    .number()
    .int()
    .min(DURATION_STEP)
    .max(MAX_DURATION)
    .multipleOf(DURATION_STEP, 'La duración debe ser múltiplo de 15 minutos')
    .nullish(),
  period: z.enum(EVENT_PERIODS).nullish(),
});
