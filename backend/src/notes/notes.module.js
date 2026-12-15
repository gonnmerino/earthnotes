import { Module } from '@nestjs/common';
import { NotesController } from './notes.controller';
import { AuthModule } from '../auth/auth.module';
import { CollabModule } from '../collab/collab.module';
import { NotesService } from './notes.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotesEntity } from './notes.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { NoteVersionEntity } from './note-version.entity';
import { ImagesModule } from '../images/images.module';

@Module({
  imports: [
    AuthModule,
    CollabModule,
    ImagesModule,
    TypeOrmModule.forFeature([NotesEntity, NoteMemberEntity, NoteVersionEntity]),
  ],
  controllers: [NotesController],
  providers: [NotesService],
  exports: [NotesService],
})
export class NotesModule {}
