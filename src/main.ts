import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const DEV_ORIGINS = ['http://localhost:5173'];

function allowedOrigins(): string[] {
  const configured = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return configured?.length ? configured : DEV_ORIGINS;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    cors: {
      origin: allowedOrigins(),
      credentials: true,
    },
  });

  const isProduction = process.env.NODE_ENV === 'production';

  // L'hébergeur place un proxy devant le serveur. Sans ce réglage, tous les
  // visiteurs auraient la même adresse IP pour la limite de requêtes.
  if (isProduction) app.set('trust proxy', 1);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const configService: ConfigService = app.get(ConfigService);

  const PORT = configService.get<number>('PORT') ?? 3000;

  if (!isProduction) {
    const options = new DocumentBuilder()
      .setTitle('Frost App Server')
      .setDescription('Welcome to your API')
      .addServer(`http://localhost:${PORT}`)
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, options);
    SwaggerModule.setup('doc', app, document);
  }

  await app.listen(PORT, '0.0.0.0', () => {
    Logger.log(`Server running on port ${PORT}.`, 'BOOTSTRAP - SERVER STARTED');
  });
}
bootstrap();
