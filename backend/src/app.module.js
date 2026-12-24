import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { NotesModule } from './notes/notes.module';
import { CollabModule } from './collab/collab.module';
import { SharingModule } from './sharing/sharing.module';
import { McpModule } from './mcp/mcp.module';
import { ChatModule } from './chat/chat.module';
import { EventsModule } from './events/events.module';
import { AdminModule } from './admin/admin.module';
import { ImagesModule } from './images/images.module';
import { MusicModule } from './music/music.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config) => ({
        //logging: ['query', 'error'],
        type: 'postgres',
        url: config.get('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: true,
        extra: {max: 20, idleTimeoutMillis: 30000, connectionTimeoutMillis: 2000},
      })
    }),
    UsersModule,
    AuthModule,
    NotesModule,
    CollabModule,
    SharingModule,
    McpModule,
    ChatModule,
    EventsModule,
    AdminModule,
    ImagesModule,
    MusicModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
