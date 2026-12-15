import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { NotesEntity } from '../notes/notes.entity';
import { UsersEntity } from '../users/users.entity';
import { NoteMemberEntity } from '../sharing/note-member.entity';
import { NoteImageEntity } from './note-image.entity';
import { ImageStorageService } from './image-storage.service';
import { ImagesService } from './images.service';
import { ImagesController } from './images.controller';
import { UnsplashService } from './unsplash.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([NoteImageEntity, NotesEntity, NoteMemberEntity, UsersEntity])],
  controllers: [ImagesController],
  providers: [ImagesService, ImageStorageService, UnsplashService],
  exports: [ImagesService],
})
export class ImagesModule {}
