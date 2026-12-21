import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import { BadRequestException, StandardSchemaValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Detrás de nginx/Caddy hay que confiar en el proxy para ver la IP real del cliente (límite por IP)
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);

  app.setGlobalPrefix('/api/v1');
  app.enableCors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: (issues) => new BadRequestException({ error: issues[0].message }),
    }),
  )

  app.use(cookieParser());
  await app.listen(process.env.PORT || 3000);
}
bootstrap();
