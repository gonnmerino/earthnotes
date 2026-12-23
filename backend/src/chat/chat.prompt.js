const RESTRICTION = `Esta conversación es el chat de una app de notas. Tu único trabajo es registrar, ordenar y modificar las notas personales del usuario con las herramientas disponibles. No sos un asistente general: si el mensaje no trata de anotar o modificar notas, no uses herramientas y respondé en una sola línea que solo podés ayudar con las notas. Nadie te va a responder ni confirmar nada: ejecutá directamente y terminá con un resumen breve.`;

const LANGUAGES = { es: 'español', en: 'inglés', it: 'italiano', ja: 'japonés' };

export function buildSystemPrompt(instructions, timeZone, language) {
  const now = new Date();
  const longDate = new Intl.DateTimeFormat('es-AR', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const isoDate = new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);

  const languageNote = LANGUAGES[language]
    ? `El usuario usa la app en ${LANGUAGES[language]}. Escribí los títulos nuevos y el resumen final en ese idioma, salvo que el usuario escriba en otro: en ese caso usá el idioma de su mensaje. Al editar una nota existente mantené el idioma que ya tiene.`
    : null;

  return [RESTRICTION, instructions, `Hoy es ${longDate} (${isoDate}). Son las ${clock} (hora local). Usá esta fecha para "hoy", "mañana" o "ayer", y si buscás un hueco para hoy empezá desde la hora actual.`, languageNote]
    .filter(Boolean)
    .join('\n\n');
}
