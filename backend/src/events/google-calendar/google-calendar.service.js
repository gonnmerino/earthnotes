import {
  Dependencies,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Between, In, IsNull, Not } from 'typeorm';
import { randomUUID } from 'crypto';
import { EventEntity } from '../event.entity';
import { GoogleCalendarLinkEntity } from './google-calendar-link.entity';
import { decryptToken, encryptToken } from './google-calendar.crypto';
import {
  googleToLocal,
  localToGoogle,
  shiftWindow,
  todayIn,
} from './google-calendar.mapping';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const CALENDARS_URL = 'https://www.googleapis.com/calendar/v3/calendars';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events';

// Calendario principal del usuario: se lee y se escribe
const PRIMARY = 'primary';
// Calendario de feriados que Google suscribe para Argentina: solo lectura.
// Se puede cambiar con GOOGLE_HOLIDAY_CALENDAR_ID (vacío lo desactiva).
const DEFAULT_HOLIDAY_CALENDAR = 'es.ar#holiday@group.v.calendar.google.com';

const STATE_PURPOSE = 'google-calendar';
const STATE_TTL = '10m';
// Ventana que se sincroniza: un mes hacia atrás y un año hacia adelante
const PAST_DAYS = 30;
const FUTURE_DAYS = 365;
const SYNC_INTERVAL_MS = 10 * 60 * 1000;
const TOKEN_MARGIN_MS = 60 * 1000;
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };

// Respuesta de Google cuando el evento o el calendario no existe
const MISSING = Symbol('missing');

const logger = new Logger('GoogleCalendar');

// Error con un código que el controlador usa para avisar al frontend
export class GoogleCalendarError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const calendarOf = (row) => row.google_calendar_id ?? PRIMARY;
const isWritable = (row) => calendarOf(row) === PRIMARY;

const readOnlyCalendars = () => {
  const id = process.env.GOOGLE_HOLIDAY_CALENDAR_ID ?? DEFAULT_HOLIDAY_CALENDAR;
  return id ? [id] : [];
};

@Injectable()
@Dependencies(
  getRepositoryToken(EventEntity),
  getRepositoryToken(GoogleCalendarLinkEntity),
  JwtService,
  ConfigService,
)
export class GoogleCalendarService {
  constructor(eventsRepository, linksRepository, jwtService, configService) {
    this.eventsRepository = eventsRepository;
    this.linksRepository = linksRepository;
    this.jwtService = jwtService;
    this.timeZone = configService.get('APP_TIMEZONE') || 'America/Argentina/Buenos_Aires';
    this.tokenCache = new Map();
    this.running = new Map();
  }

  onModuleInit() {
    if (!this.isEnabled()) return;
    this.timer = setInterval(() => this.syncAll(), SYNC_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  isEnabled() {
    return Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.API_PUBLIC_URL,
    );
  }

  redirectUri() {
    return `${process.env.API_PUBLIC_URL}/calendar/google/callback`;
  }

  findLink(userId) {
    return this.linksRepository.findOne({ where: { user: { id: userId } } });
  }

  async status(userId) {
    if (!this.isEnabled()) return { available: false, connected: false };
    const link = await this.findLink(userId);
    return {
      available: true,
      connected: Boolean(link),
      last_synced_at: link?.last_synced_at ?? null,
      last_error: link?.last_error ?? null,
    };
  }

  async connectUrl(userId) {
    if (!this.isEnabled())
      throw new ServiceUnavailableException({ error: 'Google Calendar no está configurado en el servidor' });

    // El state va firmado y con el usuario adentro: el callback sabe a quién vincular sin cookies
    const state = await this.jwtService.signAsync(
      { sub: userId, purpose: STATE_PURPOSE },
      { expiresIn: STATE_TTL },
    );
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      redirect_uri: this.redirectUri(),
      response_type: 'code',
      scope: SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });
    return `${AUTH_URL}?${params}`;
  }

  // Termina el flujo de conexión. Devuelve el id del usuario conectado o lanza GoogleCalendarError.
  async completeConnection({ code, state, error }) {
    if (error) throw new GoogleCalendarError('denied');
    if (!code || !state) throw new GoogleCalendarError('state');

    let payload;
    try {
      payload = await this.jwtService.verifyAsync(state);
    } catch {
      throw new GoogleCalendarError('state');
    }
    if (payload.purpose !== STATE_PURPOSE || !payload.sub) throw new GoogleCalendarError('state');
    const userId = payload.sub;

    let tokens;
    try {
      tokens = await this.tokenRequest({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri(),
      });
    } catch {
      throw new GoogleCalendarError('failed');
    }
    if (!tokens.refresh_token) throw new GoogleCalendarError('no_refresh');

    const encrypted = encryptToken(tokens.refresh_token);
    const existing = await this.findLink(userId);
    if (existing) {
      await this.linksRepository.update(
        { id: existing.id },
        { refresh_token_enc: encrypted, last_error: null },
      );
    } else {
      await this.linksRepository.save({
        id: randomUUID(),
        refresh_token_enc: encrypted,
        user: { id: userId },
      });
    }
    this.cacheAccessToken(userId, tokens);

    try {
      await this.syncUser(userId);
    } catch (err) {
      logger.warn(`Primera sincronización de ${userId} falló: ${err.message}`);
    }
    return userId;
  }

  async disconnect(userId) {
    const link = await this.findLink(userId);
    if (link) {
      try {
        await fetch(REVOKE_URL, {
          method: 'POST',
          headers: FORM,
          body: new URLSearchParams({ token: decryptToken(link.refresh_token_enc) }),
        });
      } catch {
        // Si Google no responde, igual se borra el vínculo local
      }
      await this.linksRepository.delete({ id: link.id });
    }
    // Los feriados importados (solo lectura) se borran; los eventos propios quedan en Earthnotes
    await this.eventsRepository.delete({
      user: { id: userId },
      google_calendar_id: Not(In([PRIMARY])),
    });
    await this.eventsRepository.update(
      { user: { id: userId }, google_event_id: Not(IsNull()) },
      { google_event_id: null, google_calendar_id: null },
    );
    this.tokenCache.delete(userId);
    return { connected: false };
  }

  // ---- Hooks llamados por EventsService: nunca fallan la operación local ----

  async afterCreate(userId, event) {
    await this.attempt('crear', userId, () => this.pushNew(userId, event));
  }

  async afterUpdate(userId, event) {
    // Los feriados son de solo lectura: el cambio queda local hasta la próxima sincronización
    if (!isWritable(event)) return;
    await this.attempt('editar', userId, async () => {
      const token = await this.accessTokenFor(userId);
      if (!token) return;
      if (!event.google_event_id) return this.pushNew(userId, event);
      const result = await this.api(token, {
        method: 'PATCH',
        id: event.google_event_id,
        body: localToGoogle(event, this.timeZone),
      });
      // Si el evento se borró en Google, se vuelve a crear
      if (result === MISSING) await this.pushNew(userId, event);
    });
  }

  async afterDelete(userId, event) {
    if (!event.google_event_id || !isWritable(event)) return;
    await this.attempt('borrar', userId, async () => {
      const token = await this.accessTokenFor(userId);
      if (token) await this.api(token, { method: 'DELETE', id: event.google_event_id });
    });
  }

  async attempt(action, userId, job) {
    if (!this.isEnabled()) return;
    try {
      await job();
    } catch (err) {
      logger.warn(`No se pudo ${action} el evento en Google (${userId}): ${err.message}`);
    }
  }

  // ---- Sincronización ----

  async syncAll() {
    try {
      const links = await this.linksRepository.find({ relations: { user: true } });
      for (const link of links) {
        await this.syncUser(link.user.id).catch((err) =>
          logger.warn(`Sincronización de ${link.user.id} falló: ${err.message}`),
        );
      }
    } catch (err) {
      logger.error(`Sincronización periódica: ${err.message}`);
    }
  }

  // Evita dos sincronizaciones simultáneas del mismo usuario
  syncUser(userId) {
    if (this.running.has(userId)) return this.running.get(userId);
    const job = this.runSync(userId).finally(() => this.running.delete(userId));
    this.running.set(userId, job);
    return job;
  }

  async runSync(userId) {
    const token = await this.accessTokenFor(userId);
    if (!token) return null;

    const window = shiftWindow(todayIn(this.timeZone), PAST_DAYS, FUTURE_DAYS);
    try {
      const pushedIds = await this.pushUnlinked(userId, token, window);
      await this.pullWindow(userId, token, window, pushedIds);
      const link = await this.findLink(userId);
      if (link) {
        await this.linksRepository.update(
          { id: link.id },
          { last_synced_at: new Date(), last_error: null },
        );
      }
    } catch (err) {
      const link = await this.findLink(userId);
      if (link) await this.linksRepository.update({ id: link.id }, { last_error: err.message });
      throw err;
    }
    return true;
  }

  // Envía a Google los eventos locales que todavía no tienen id de Google
  async pushUnlinked(userId, token, { from, to }) {
    const rows = await this.eventsRepository.find({
      where: { user: { id: userId }, google_event_id: IsNull(), date: Between(from, to) },
    });
    const pushed = new Set();
    for (const row of rows) {
      const googleId = await this.createRemote(token, userId, row);
      pushed.add(googleId);
    }
    return pushed;
  }

  // Trae los eventos de cada calendario de la ventana y los refleja en Earthnotes
  async pullWindow(userId, token, window, pushedIds) {
    // Eventos ya vinculados a Google, indexados por calendario + id de evento
    const linked = await this.eventsRepository.find({
      where: { user: { id: userId }, google_event_id: Not(IsNull()), date: Between(window.from, window.to) },
    });
    const byKey = new Map();
    for (const row of linked) {
      const key = `${calendarOf(row)}|${row.google_event_id}`;
      if (byKey.has(key)) {
        // Duplicado: puede quedar si una creación local se cruzó con una sincronización
        await this.eventsRepository.delete({ id: row.id });
      } else {
        byKey.set(key, row);
      }
    }

    for (const calendarId of [PRIMARY, ...readOnlyCalendars()]) {
      const items = await this.listEvents(token, calendarId, window);
      if (items === MISSING) {
        if (calendarId === PRIMARY) throw new Error('No se encontró el calendario principal');
        // Si el calendario no está disponible no se borra nada de lo que ya estaba
        logger.warn(`El calendario ${calendarId} no está disponible para este usuario`);
        continue;
      }

      // Solo se llega acá si la descarga completa salió bien; así no se borra nada por un error de red
      const seen = new Set();
      for (const item of items) {
        if (item.status === 'cancelled') continue;
        const fields = googleToLocal(item, this.timeZone);
        if (!fields) continue;

        const key = `${calendarId}|${fields.google_event_id}`;
        seen.add(key);
        const row = byKey.get(key);
        if (row) {
          await this.eventsRepository.update({ id: row.id }, {
            title: fields.title,
            date: fields.date,
            time: fields.time,
            period: fields.period,
            duration_min: fields.duration_min,
          });
        } else {
          const saved = await this.eventsRepository.save({
            id: randomUUID(),
            user: { id: userId },
            ...fields,
            google_calendar_id: calendarId,
          });
          byKey.set(key, saved);
        }
      }

      // Eventos de este calendario que ya no existen allá (borrados o fuera de la ventana)
      for (const [key, row] of [...byKey]) {
        if (!key.startsWith(`${calendarId}|`) || seen.has(key)) continue;
        if (calendarId === PRIMARY && pushedIds.has(row.google_event_id)) continue;
        await this.eventsRepository.delete({ id: row.id });
        byKey.delete(key);
      }
    }
  }

  // Lista todos los eventos de un calendario dentro de la ventana (con paginación)
  async listEvents(token, calendarId, { from, to }) {
    const items = [];
    let pageToken;
    do {
      const query = {
        singleEvents: 'true',
        timeMin: `${from}T00:00:00Z`,
        timeMax: `${to}T23:59:59Z`,
        maxResults: '2500',
      };
      if (pageToken) query.pageToken = pageToken;
      const page = await this.api(token, { calendarId, query });
      if (page === MISSING) return MISSING;
      items.push(...(page.items ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return items;
  }

  async pushNew(userId, event) {
    const token = await this.accessTokenFor(userId);
    if (!token) return null;
    return this.createRemote(token, userId, event);
  }

  async createRemote(token, userId, event) {
    const created = await this.api(token, { method: 'POST', body: localToGoogle(event, this.timeZone) });
    await this.eventsRepository.update(
      { id: event.id },
      { google_event_id: created.id, google_calendar_id: PRIMARY },
    );
    return created.id;
  }

  // ---- Tokens y llamadas a Google ----

  cacheAccessToken(userId, tokens) {
    this.tokenCache.set(userId, {
      token: tokens.access_token,
      expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
    });
  }

  // Devuelve un access token vigente, o null si el usuario no tiene calendario conectado
  async accessTokenFor(userId) {
    const cached = this.tokenCache.get(userId);
    if (cached && cached.expiresAt - TOKEN_MARGIN_MS > Date.now()) return cached.token;

    const link = await this.findLink(userId);
    if (!link) return null;

    let tokens;
    try {
      tokens = await this.tokenRequest({
        grant_type: 'refresh_token',
        refresh_token: decryptToken(link.refresh_token_enc),
      });
    } catch (err) {
      if (err.googleError === 'invalid_grant') {
        this.tokenCache.delete(userId);
        await this.linksRepository.update(
          { id: link.id },
          { last_error: 'Google ya no autoriza el acceso. Volvé a conectar tu calendario.' },
        );
      }
      throw err;
    }
    this.cacheAccessToken(userId, tokens);
    return tokens.access_token;
  }

  async tokenRequest(params) {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: FORM,
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        ...params,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(`Google respondió ${res.status} al renovar el acceso`);
      err.googleError = data.error;
      throw err;
    }
    return data;
  }

  async api(token, { calendarId = PRIMARY, method = 'GET', id = '', query, body } = {}) {
    const base = `${CALENDARS_URL}/${encodeURIComponent(calendarId)}/events`;
    const url = new URL(id ? `${base}/${encodeURIComponent(id)}` : base);
    if (query) url.search = new URLSearchParams(query).toString();
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 404 || res.status === 410) return MISSING;
    if (!res.ok) throw new Error(`Google Calendar respondió ${res.status}`);
    return res.status === 204 ? null : res.json();
  }
}
