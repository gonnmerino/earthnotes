import {
  Bind,
  Body,
  Controller,
  Delete,
  Dependencies,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { ImagesService } from './images.service';
import { setCoverSchema, unsplashImportSchema } from './images.schemas';
import { UnsplashService } from './unsplash.service';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ONE_YEAR_SECONDS = 31536000;

@Controller()
@Dependencies(ImagesService, UnsplashService)
export class ImagesController {
  constructor(imagesService, unsplashService) {
    this.imagesService = imagesService;
    this.unsplashService = unsplashService;
  }

  @Post('notes/:noteId/images')
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  @Bind(Req(), Param('noteId'), UploadedFile())
  async upload(req, noteId, file) {
    return this.imagesService.upload(req.user.id, noteId, file);
  }

  @Get('unsplash/search')
  @UseGuards(AuthGuard)
  @Bind(Query('q'), Query('page'))
  async searchUnsplash(query, page) {
    return this.unsplashService.search(query, page);
  }

  @Post('notes/:noteId/unsplash')
  @UseGuards(AuthGuard)
  @Bind(Req(), Param('noteId'), Body({ schema: unsplashImportSchema }))
  async importUnsplash(req, noteId, body) {
    return this.unsplashService.importPhoto(req.user.id, noteId, body.photo_id);
  }

  @Put('notes/:noteId/cover')
  @UseGuards(AuthGuard)
  @Bind(Req(), Param('noteId'), Body({ schema: setCoverSchema }))
  async setCover(req, noteId, body) {
    return this.imagesService.setCover(req.user.id, noteId, body.image_id);
  }

  @Delete('notes/:noteId/cover')
  @UseGuards(AuthGuard)
  @Bind(Req(), Param('noteId'))
  async clearCover(req, noteId) {
    return this.imagesService.clearCover(req.user.id, noteId);
  }

  @Put('users/me/avatar')
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  @Bind(Req(), UploadedFile())
  async setAvatar(req, file) {
    return this.imagesService.setAvatar(req.user.id, file);
  }

  @Delete('users/me/avatar')
  @UseGuards(AuthGuard)
  @Bind(Req())
  async clearAvatar(req) {
    return this.imagesService.clearAvatar(req.user.id);
  }

  @Get('avatars/:id')
  @Bind(Param('id'), Res())
  async avatar(id, res) {
    this.send(res, await this.imagesService.readAvatar(id));
  }

  @Get('images/:id')
  @Bind(Param('id'), Res())
  async full(id, res) {
    this.send(res, await this.imagesService.read(id, false));
  }

  @Get('images/:id/thumb')
  @Bind(Param('id'), Res())
  async thumb(id, res) {
    this.send(res, await this.imagesService.read(id, true));
  }

  send(res, buffer) {
    res.set({
      'Content-Type': 'image/webp',
      'Cache-Control': `public, max-age=${ONE_YEAR_SECONDS}, immutable`,
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(buffer);
  }
}
