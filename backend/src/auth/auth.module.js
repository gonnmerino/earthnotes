import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefreshTokenEntity } from './refresh-token.entity';
import { PendingRegistrationEntity } from './pending-registration.entity';
import { MailService } from './mail.service';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [UsersModule,
    // Límite general por IP; las rutas sensibles del controlador definen uno más estricto
    ThrottlerModule.forRoot([{ ttl: 60 * 1000, limit: 30 }]),
    TypeOrmModule.forFeature([RefreshTokenEntity, PendingRegistrationEntity]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config) => ({
        secret: config.get('JWT_SECRET'),
        signOptions: {expiresIn: '15m'},
      }),
    }),
  ],
  providers: [AuthService, MailService],
  controllers: [AuthController],
  exports: [JwtModule],
})
export class AuthModule {}
