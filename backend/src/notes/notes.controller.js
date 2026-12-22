import {
  Bind,
  Body,
  Controller, Delete,
  Dependencies,
  Get, HttpCode, Param, Patch,
  Post, Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { NotesService } from './notes.service';
import { createNoteSchema, homeOrderSchema, updateContentSchema, updateNoteSchema } from './notes.schemas';

@Controller('notes')
@UseGuards(AuthGuard)
@Dependencies(NotesService)
export class NotesController {
  constructor(notesService) {
    this.notesService = notesService;
  }

  @Get()
  @Bind(Req())
  async allNotesFromUser(req) {
    return this.notesService.allNotesFromUser(req.user.id);
  }

  @Get('ids')
  @Bind(Req())
  async noteIdsFromUser(req) {
    return this.notesService.noteIdsFromUser(req.user.id);
  }

  @Get('order')
  @Bind(Req())
  async homeOrder(req) {
    return this.notesService.homeOrder(req.user.id);
  }

  @Put('order')
  @Bind(Req(), Body({ schema: homeOrderSchema }))
  async saveHomeOrder(req, body) {
    return this.notesService.saveHomeOrder(req.user.id, body.ids, body.sizes);
  }

  @Post()
  @Bind(Req(), Body({ schema: createNoteSchema}))
  async createNote(req, body) {
    return this.notesService.createNote(req.user.id, body)
  }

  @Patch(':id')
  @Bind(Req(), Param('id'), Body({ schema: updateNoteSchema}))
  async updateNote(req, id, body) {
    return this.notesService.updateNote(req.user.id, id, body)
  }

  @Patch(':id/content')
  @Bind(Req(), Param('id'), Body({ schema: updateContentSchema }))
  async updateContent(req, id, body) {
    return this.notesService.updateContent(req.user.id, id, body.content);
  }

  @Delete(':id')
  @Bind(Req(), Param('id'))
  async deleteNote(req, id){
    return this.notesService.deleteNote(req.user.id, id)
  }

  @Get('trash')
  @Bind(Req())
  async allNotesInTrash(req) {
    return this.notesService.allNotesInTrash(req.user.id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @Bind(Req(), Param('id'))
  async restoreNote(req, id) {
    return this.notesService.restoreNote(req.user.id, id);
  }

  @Delete(':id/permanent')
  @Bind(Req(), Param('id'))
  async permanentDeleteNote(req, id) {
    return this.notesService.permanentDeleteNote(req.user.id, id);
  }
}
