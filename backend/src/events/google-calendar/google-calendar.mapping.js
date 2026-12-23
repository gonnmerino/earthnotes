// Conversión entre eventos de Earthnotes y eventos de Google Calendar.
// Earthnotes guarda fecha + hora exacta, o fecha + franja (mañana/tarde/noche), o solo fecha (día completo).

// Horario que se usa al enviar una franja a Google Calendar
export const PERIOD_HOURS = {
  mañana: ['08:00', '12:00'],
  tarde: ['12:00', '18:00'],
  noche: ['18:00', '23:00'],
};

// Google exige una hora de fin posterior al inicio. Un evento sin duración en Earthnotes
// se envía con el mínimo que acepta Google, para no inventar una duración.
const MIN_GOOGLE_DURATION_MIN = 1;

const shiftDate = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const shiftTime = (date, time, minutes) => {
  const d = new Date(`${date}T${time}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + minutes);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
};

// Fecha (YYYY-MM-DD) y hora (HH:MM) de un instante, en la zona horaria indicada
export function localParts(instant, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(instant))
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export const todayIn = (timeZone) => localParts(Date.now(), timeZone).date;

export function localToGoogle(event, timeZone) {
  const summary = event.title;
  if (event.time) {
    const end = shiftTime(event.date, event.time, event.duration_min ?? MIN_GOOGLE_DURATION_MIN);
    return {
      summary,
      start: { dateTime: `${event.date}T${event.time}:00`, timeZone },
      end: { dateTime: `${end.date}T${end.time}:00`, timeZone },
    };
  }
  if (event.period) {
    const [from, to] = PERIOD_HOURS[event.period];
    return {
      summary,
      start: { dateTime: `${event.date}T${from}:00`, timeZone },
      end: { dateTime: `${event.date}T${to}:00`, timeZone },
    };
  }
  // Día completo: en Google el fin es exclusivo
  return {
    summary,
    start: { date: event.date },
    end: { date: shiftDate(event.date, 1) },
  };
}

// Duración en minutos entre inicio y fin de un evento de Google, redondeada a 15 min (null si no aplica)
function durationOf(item) {
  if (!item.start?.dateTime || !item.end?.dateTime) return null;
  const minutes = Math.round((Date.parse(item.end.dateTime) - Date.parse(item.start.dateTime)) / 60000);
  if (minutes <= 0) return null;
  return Math.min(1440, Math.ceil(minutes / 15) * 15);
}

// Devuelve los campos locales de un evento de Google, o null si no corresponde importarlo
export function googleToLocal(item, timeZone) {
  const title = (item.summary || 'Sin título').trim().slice(0, 200) || 'Sin título';
  if (item.start?.date) {
    return { google_event_id: item.id, title, date: item.start.date, time: null, period: null, duration_min: null };
  }
  if (item.start?.dateTime) {
    const { date, time } = localParts(item.start.dateTime, timeZone);
    return { google_event_id: item.id, title, date, time, period: null, duration_min: durationOf(item) };
  }
  return null;
}

export function shiftWindow(today, pastDays, futureDays) {
  return { from: shiftDate(today, -pastDays), to: shiftDate(today, futureDays) };
}

export { shiftDate };
