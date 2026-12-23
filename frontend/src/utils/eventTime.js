// Duraciones de los eventos con hora (en minutos)
export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480];

const pad = (value) => String(value).padStart(2, "0");
const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

// "1 h 30 min", "2 horas", "45 min"
export const durationLabel = (minutes, t) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return t("{n} min", {n: rest});
  if (!rest) return hours === 1 ? t("1 hora") : t("{n} horas", {n: hours});
  return t("{h} h {m} min", {h: hours, m: rest});
};

// Hora de fin, o null si no hay duración o cruza la medianoche
export const endTimeOf = (time, duration) => {
  if (!time || !duration) return null;
  const end = toMinutes(time) + Number(duration);
  if (end >= 1440) return null;
  return `${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
};

// "10:00–12:00", o solo "10:00" si no hay duración
export const rangeOf = (time, duration) => {
  const end = endTimeOf(time, duration);
  return end ? `${time}–${end}` : time;
};
