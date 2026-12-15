import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CollabModule } from '../collab/collab.module';
import { NotesEntity } from '../notes/notes.entity';
import { ShareLinkEntity } from './share-link.entity';
import { NoteMemberEntity } from './note-member.entity';
import { NoteBanEntity } from './note-ban.entity';
import { NoteJoinRequestEntity } from './note-join-request.entity';
import { SharingService } from './sharing.service';
import { SharingController } from './sharing.controller';
import { PublicSharingController } from './public-sharing.controller';

@Module({
  imports: [
    AuthModule,
    CollabModule,
    TypeOrmModule.forFeature([NotesEntity, ShareLinkEntity, NoteMemberEntity, NoteBanEntity, NoteJoinRequestEntity]),
  ],
  providers: [SharingService],
  controllers: [SharingController, PublicSharingController],
})
export class SharingModule {}
