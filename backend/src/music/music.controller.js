import { BadRequestException, Bind, Controller, Dependencies, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { MusicService } from './music.service';

const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

@Controller('music')
@UseGuards(AuthGuard)
@Dependencies(MusicService)
export class MusicController {
  constructor(musicService) {
    this.musicService = musicService;
  }

  @Get('artists')
  @Bind(Query('q'))
  async artists(q) {
    const query = clean(q, 80);
    if (query.length < 2) return [];
    return this.musicService.searchArtists(query);
  }

  @Get('random')
  @Bind(Query('artist'), Query('exclude'))
  async random(artist, exclude) {
    const name = clean(artist, 100);
    if (!name) throw new BadRequestException({ error: 'Falta el artista' });
    return this.musicService.randomTrack(name, clean(exclude, 40));
  }
}
