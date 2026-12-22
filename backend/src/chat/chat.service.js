import {
  BadRequestException,
  Dependencies,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { randomUUID } from 'crypto';
import { NotesMcpService } from '../mcp/notes-mcp.service';
import { NotesService } from '../notes/notes.service';
import { EventsService } from '../events/events.service';
import { ChatUsageService } from './chat-usage.service';
import { GeminiProvider, ProviderError } from './gemini.provider';
import { buildSystemPrompt } from './chat.prompt';

const MAX_STEPS = 8;
const MAX_LINES = 4;
const MAX_LINE_LENGTH = 120;
const LIST_MARKER = /^([-*+]|\d+\.)\s+(\[[ xX]\]\s+)?/;
const UNAVAILABLE = 'El chat no está disponible en este momento. Probá de nuevo en un rato.';

const toLines = (text) => (text ?? '')
    .split('\n')
    .map((line) => line.trim().replace(LIST_MARKER, ''))
    .filter(Boolean)
    .map((line) => (line.length > MAX_LINE_LENGTH ? `${line.slice(0, MAX_LINE_LENGTH - 1)}…` : line));

const CALENDAR_KEY = 'calendar';

const summarize = (event) => {
  if (event.type === 'event') return [event.text];
  const previous = new Set(toLines(event.removed));
  const current = toLines(event.text);
  const added = current.filter((line) => !previous.has(line));
  if (added.length > 0) return added;

  const kept = new Set(current);
  return [...previous].filter((line) => !kept.has(line)).map((line) => `Quitó: ${line}`);
};

@Injectable()
@Dependencies(NotesMcpService, NotesService, EventsService, ChatUsageService, ConfigService)
export class ChatService {
  logger = new Logger(ChatService.name);
  inFlight = new Set();

  constructor(notesMcpService, notesService, eventsService, usageService, configService) {
    this.notesMcpService = notesMcpService;
    this.notesService = notesService;
    this.eventsService = eventsService;
    this.usageService = usageService;
    this.timeZone = usageService.timeZone;
    this.provider = new GeminiProvider({
      apiKey: configService.get('GEMINI_API_KEY'),
      model: configService.get('GEMINI_MODEL'),
      baseUrl: configService.get('GEMINI_BASE_URL'),
    });
  }

  async chat(userId, message, language) {
    if (!this.provider.isConfigured()) {
      throw new ServiceUnavailableException({ error: 'El chat todavía no está configurado.' });
    }
    if (this.inFlight.has(userId)) {
      throw new HttpException(
        { error: 'Todavía estoy procesando tu mensaje anterior.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.inFlight.add(userId);
    try {
      await this.usageService.consume(userId);
      return await this.run(userId, message, language);
    } finally {
      this.inFlight.delete(userId);
    }
  }

  async undo(userId, { type, note_id, batch_id, created }) {
    if (type === 'calendar') return this.eventsService.removeBatch(userId, batch_id);
    if (!note_id) throw new BadRequestException({ error: 'Falta note_id' });
    if (created) return this.notesService.deleteNote(userId, note_id);
    return this.notesService.undoBatch(userId, note_id, batch_id);
  }

  async run(userId, message, language) {
    const batchId = randomUUID();
    const changes = new Map();
    const onChange = (event) => {
      const isEvent = event.type === 'event';
      const key = isEvent ? CALENDAR_KEY : event.noteId;
      const entry = changes.get(key) ?? {
        type: isEvent ? 'calendar' : 'note',
        note_id: key,
        title: isEvent ? 'Calendario' : event.title,
        created: false,
        lines: [],
      };
      entry.created = entry.created || event.type === 'created';
      entry.lines.push(...summarize(event));
      entry.lines = entry.lines.slice(0, MAX_LINES);
      changes.set(key, entry);
    };
    const result = () => ({ ok: true, batch_id: batchId, changes: [...changes.values()] });

    const server = this.notesMcpService.createServer(userId, { batchId, onChange });
    const client = new Client({ name: 'my-editor-chat', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const { tools } = await client.listTools();
      const system = buildSystemPrompt(client.getInstructions(), this.timeZone, language);
      const session = this.provider.createSession({ system, tools, message });
      const used = [];

      let step = await session.next();
      for (let i = 0; i < MAX_STEPS && step.toolCalls.length > 0; i++) {
        const results = [];
        for (const call of step.toolCalls) {
          used.push(call.name);
          const result = await client.callTool({ name: call.name, arguments: call.args });
          results.push({
            id: call.id,
            name: call.name,
            isError: result.isError === true,
            text: result.content?.map((part) => part.text ?? '').join('\n') ?? '',
          });
        }
        step = await session.next(results);
      }

      this.logger.log(`user=${userId} herramientas=[${used.join(', ')}]`);
      return result();
    } catch (error) {
      const httpError = this.toHttpError(error);
      if (changes.size === 0) throw httpError;
      return result();
    } finally {
      await client.close();
      await server.close();
    }
  }

  toHttpError(error) {
    if (error instanceof HttpException) return error;
    if (error instanceof ProviderError) {
      this.logger.error(`Proveedor (${error.status}): ${error.message}`);
      return new ServiceUnavailableException({ error: UNAVAILABLE });
    }
    this.logger.error(error?.stack ?? String(error));
    return new ServiceUnavailableException({ error: UNAVAILABLE });
  }
}
