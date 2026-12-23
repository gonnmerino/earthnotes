import { Bind, Controller, Delete, Dependencies, Get, Logger, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../auth/auth.guard';
import { GoogleCalendarError, GoogleCalendarService } from './google-calendar.service';

const logger = new Logger('GoogleCalendar');

@Controller('calendar/google')
@Dependencies(GoogleCalendarService)
export class GoogleCalendarController {
  constructor(googleCalendarService) {
    this.googleCalendarService = googleCalendarService;
  }

  @Get('status')
  @UseGuards(AuthGuard)
  @Bind(Req())
  status(req) {
    return this.googleCalendarService.status(req.user.id);
  }

  @Post('connect')
  @UseGuards(AuthGuard)
  @Bind(Req())
  async connect(req) {
    return { url: await this.googleCalendarService.connectUrl(req.user.id) };
  }

  // Google vuelve acá con el navegador del usuario: no lleva el token de acceso, el state firmado identifica al usuario
  @Get('callback')
  @Bind(Query(), Res())
  async callback(query, res) {
    const frontend = process.env.FRONTEND_URL;
    try {
      await this.googleCalendarService.completeConnection(query);
      return res.redirect(`${frontend}/?calendar=connected`);
    } catch (err) {
      const code = err instanceof GoogleCalendarError ? err.code : 'failed';
      if (code === 'failed') logger.error(`Conexión con Google Calendar falló: ${err.message}`);
      return res.redirect(`${frontend}/?calendar_error=${code}`);
    }
  }

  @Post('sync')
  @UseGuards(AuthGuard)
  @Bind(Req())
  async sync(req) {
    await this.googleCalendarService.syncUser(req.user.id).catch(() => {});
    return this.googleCalendarService.status(req.user.id);
  }

  @Delete()
  @UseGuards(AuthGuard)
  @Bind(Req())
  disconnect(req) {
    return this.googleCalendarService.disconnect(req.user.id);
  }
}
