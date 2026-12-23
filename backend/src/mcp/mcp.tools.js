import { z } from 'zod';

const MAX_CONTENT = 100000;
const LIST_ITEM = /^\s*([-*+]|\d+\.)\s/;

export const textResult = (value) => ({
  content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }],
});

export const errorResult = (message) => ({
  isError: true,
  content: [{ type: 'text', text: message }],
});

// Algunos modelos mandan los saltos de línea como texto literal (backslash + n) en vez de un salto real.
// Solo se corrige si el texto no tiene ningún salto real, para no tocar contenido que ya viene bien.
export const unescapeNewlines = (text) =>
  text.includes('\\n') && !/[\r\n]/.test(text) ? text.replace(/(?:\\r)?\\n/g, '\n') : text;

const joinMarkdown = (content, text) => {
  const base = content.replace(/\s+$/, '');
  if (!base) return text;
  const lastLine = base.split('\n').pop();
  const separator = LIST_ITEM.test(lastLine) && LIST_ITEM.test(text) ? '\n' : '\n\n';
  return `${base}${separator}${text}`;
};

export const NOTES_INSTRUCTIONS = `Sos el asistente de notas personales del usuario. Cuando el usuario te cuenta algo que quiere conservar (lo que hizo, gastó, compró, tiene pendiente o una idea) o te pide anotar algo, guardalo en sus notas directamente, sin pedir confirmación:
1. Llamá a list_notes y leé con read_note las notas que puedan corresponder.
2. Agregá cada dato a la nota adecuada. Si la nota tiene listas o secciones, insertá el dato dentro de la lista o sección que corresponde con replace_text (incluí la línea vecina en old_text y repetila en new_text); usá append_text solo si va al final de la nota. Si ninguna nota sirve, creá una con create_note.
3. Usá las palabras del usuario y su idioma. No inventes datos (montos, fechas, nombres). Si falta un dato, anotá igual lo que sí dijo.
4. Si dudás entre dos notas, elegí la más específica.
5. Si el mensaje menciona algo con fecha o momento (un turno, una salida, un compromiso, un cumpleaños), además de la nota que corresponda creá el evento con create_event. Calculá la fecha desde la fecha de hoy. Antes revisá con list_events que no exista ya, y no crees eventos para cosas sin fecha. Si dijo cuánto dura (ej: "una reunión de 2 horas a las 10"), pasá la duración en minutos; si no lo dijo, no la inventes. Si el usuario tiene que hacer algo que necesita tiempo pero no dijo a qué hora (ej: "tengo que estudiar 1 hora hoy"), usá find_free_time para buscar un hueco libre que no pise sus compromisos y agendalo en esa hora: así, si ya tiene algo reservado, queda después. Si create_event devuelve overlaps, avisá en el resumen qué se pisa.
6. Al terminar, resumí en pocas líneas qué cambiaste y en qué nota. El usuario puede pedir deshacer y ahí usás undo.`;

const noteIdSchema =z.string().describe('Id de la nota, tal como lo devuelve list_notes');

export const guarded = (handler) => async (args) => {
  try {
    return await handler(args);
  } catch (error) {
    const message = error?.response?.error ?? error?.message ?? 'Error inesperado';
    return errorResult(message);
  }
};

const PREVIEW_LENGTH = 150;

const preview = (content) => content.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_LENGTH);

export function registerNoteTools(server, userId, notesService, context = {}) {
  const batchId = context.batchId ?? null;
  const notify = context.onChange ?? (() => {});

  server.registerTool(
    'list_notes',
    {
      description:
        'Lista las notas personales del usuario (no incluye las compartidas con otras personas). Devuelve id, título, descripción y fecha de última modificación. Usala siempre antes de crear una nota para ver si ya existe una adecuada.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    guarded(async () => {
      const notes = await notesService.personalNotesFromUser(userId);
      return textResult(
        notes.map((note) => ({
          id: note.id,
          title: note.title,
          description: note.description,
          preview: preview(note.content),
          is_pinned: note.is_pinned,
          updated_at: note.updated_at,
        })),
      );
    }),
  );

  server.registerTool(
    'read_note',
    {
      description:
        'Devuelve el contenido completo en markdown de una nota personal. Leela antes de modificarla para copiar el texto exacto que vas a reemplazar.',
      inputSchema: { note_id: noteIdSchema },
      annotations: { readOnlyHint: true },
    },
    guarded(async ({ note_id }) => {
      const note = await notesService.personalNoteFromUser(userId, note_id);
      if (!note) return errorResult('Nota no encontrada');
      return textResult({
        id: note.id,
        title: note.title,
        description: note.description,
        content: note.content,
      });
    }),
  );

  server.registerTool(
    'create_note',
    {
      description:
        'Crea una nota nueva. Usala solo si ninguna nota existente sirve para el tema (revisá list_notes antes). Escribí el título y el contenido en el idioma del usuario y con sus mismas palabras, sin inventar datos. El contenido es markdown. Si ya existe una nota con ese título, se le agrega un número.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Título corto de la nota'),
        content: z.string().max(MAX_CONTENT).describe('Contenido inicial en markdown'),
      },
    },
    guarded(async ({ title, content }) => {
      const note = await notesService.createNote(userId, { title, content: unescapeNewlines(content), is_pinned: false });
      notify({ type: 'created', noteId: note.id, title: note.title, text: content });
      return textResult({ id: note.id, title: note.title });
    }),
  );

  server.registerTool(
    'append_text',
    {
      description:
        'Agrega texto en markdown al final de una nota existente. Si la nota termina en una lista y el texto es un ítem ("- ..."), se continúa la lista. Para insertar en otro lugar (por ejemplo antes de una línea de total) usá replace_text. Usá las palabras del usuario, no inventes datos. Los saltos de línea van como saltos reales, nunca como la secuencia escapada "\\n".',
      inputSchema: {
        note_id: noteIdSchema,
        text: z.string().min(1).max(5000).describe('Texto en markdown a agregar'),
      },
    },
    guarded(async ({ note_id, text: rawText }) => {
      const text = unescapeNewlines(rawText).trim();
      if (!text) return errorResult('El texto está vacío');
      const note = await notesService.personalNoteFromUser(userId, note_id);
      if (!note) return errorResult('Nota no encontrada');
      await notesService.replaceContentWithSnapshot(userId, note_id, joinMarkdown(note.content, text), batchId);
      notify({ type: 'appended', noteId: note.id, title: note.title, text });
      return textResult({ ok: true, id: note.id, title: note.title });
    }),
  );

  server.registerTool(
    'replace_text',
    {
      description:
        'Reemplaza un fragmento de texto de una nota por otro. old_text debe copiarse exacto de lo que devuelve read_note y aparecer una sola vez; si aparece varias veces o ninguna, falla y tenés que volver a leer la nota. Sirve también para insertar: incluí la línea vecina en old_text y repetila en new_text.',
      inputSchema: {
        note_id: noteIdSchema,
        old_text: z.string().min(1).max(5000).describe('Texto actual, exacto'),
        new_text: z.string().max(5000).describe('Texto nuevo'),
      },
    },
    guarded(async ({ note_id, old_text: rawOld, new_text: rawNew }) => {
      const note = await notesService.personalNoteFromUser(userId, note_id);
      if (!note) return errorResult('Nota no encontrada');
      const new_text = unescapeNewlines(rawNew);
      // old_text se busca tal cual; si no aparece, se prueba con los saltos de línea corregidos
      const old_text = note.content.includes(rawOld) ? rawOld : unescapeNewlines(rawOld);
      const occurrences = note.content.split(old_text).length - 1;
      if (occurrences === 0) return errorResult('old_text no aparece en la nota. Volvé a leerla con read_note.');
      if (occurrences > 1)
        return errorResult(`old_text aparece ${occurrences} veces. Incluí más contexto para que sea único.`);
      const content = note.content.replace(old_text, () => new_text);
      await notesService.replaceContentWithSnapshot(userId, note_id, content, batchId);
      notify({ type: 'replaced', noteId: note.id, title: note.title, text: new_text, removed: old_text });
      return textResult({ ok: true, id: note.id, title: note.title });
    }),
  );

  server.registerTool(
    'undo',
    {
      description:
        'Deshace el último cambio hecho con append_text o replace_text en una nota, restaurando la versión anterior. Se puede repetir para ir más atrás.',
      inputSchema: { note_id: noteIdSchema },
    },
    guarded(async ({ note_id }) => {
      await notesService.restoreLastSnapshot(userId, note_id);
      return textResult({ ok: true });
    }),
  );
}
