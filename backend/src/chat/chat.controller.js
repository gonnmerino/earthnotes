import { Bind, Body, Controller, Dependencies, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ChatService } from './chat.service';
import { chatRequestSchema, undoRequestSchema } from './chat.schemas';

@Controller('chat')
@UseGuards(AuthGuard)
@Dependencies(ChatService)
export class ChatController {
  constructor(chatService) {
    this.chatService = chatService;
  }

  @Post()
  @HttpCode(200)
  @Bind(Req(), Body({ schema: chatRequestSchema }))
  async chat(req, body) {
    return this.chatService.chat(req.user.id, body.message, body.language);
  }

  @Post('undo')
  @HttpCode(200)
  @Bind(Req(), Body({ schema: undoRequestSchema }))
  async undo(req, body) {
    return this.chatService.undo(req.user.id, body);
  }
}
