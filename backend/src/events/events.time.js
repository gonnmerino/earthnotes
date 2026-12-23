// Duraciones y huecos de horario. Trabajamos en minutos desde las 00:00.

export const DURATION_STEP = 15;
export const DEFAULT_DURATION = 60; // lo que dura un evento con hora si no se indicó duración
export const MAX_DURATION = 1440;
const DAY_END = 1440;

export const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

export const toHHMM = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const roundUp = (minutes) => Math.ceil(minutes / DURATION_STEP) * DURATION_STEP;

// Intervalo que ocupa un evento con hora. Los de franja o día completo no bloquean horario.
export const busyRange = (event) => {
  const start = toMinutes(event.time);
  return [start, start + (event.duration_min ?? DEFAULT_DURATION)];
};

export const overlapping = (events, startMin, durationMin) =>
  events.filter((event) => {
    if (!event.time) return false;
    const [start, end] = busyRange(event);
    return start < startMin + durationMin && startMin < end;
  });

// Primer inicio (en minutos) desde `fromMin` donde entra un bloque de `durationMin`, o null si no hay lugar
export const findFreeSlot = (events, durationMin, fromMin = 0) => {
  const busy = events
    .filter((event) => event.time)
    .map(busyRange)
    .sort((a, b) => a[0] - b[0]);

  let cursor = roundUp(fromMin);
  for (const [start, end] of busy) {
    if (start - cursor >= durationMin) return cursor;
    cursor = Math.max(cursor, roundUp(end));
  }
  return DAY_END - cursor >= durationMin ? cursor : null;
};
