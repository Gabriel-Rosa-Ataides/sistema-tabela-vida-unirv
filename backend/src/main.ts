// Cobre: RN022, RN024, RNF001, RNF010, RNF015
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ApiException } from './common/exceptions/api.exception';
import { ErrorHandler } from './common/filters/error-handler.filter';

// Ponto de entrada do servidor NestJS configurado na porta 3000 com prefixo global /api.
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: ['http://localhost:4200', 'http://127.0.0.1:4200'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (erros) => {
        const mensagens = erros.flatMap((erro) =>
          erro.constraints ? Object.values(erro.constraints) : ['Parâmetro inválido.'],
        );
        return new ApiException(400, mensagens.join('; '));
      },
    }),
  );

  app.useGlobalFilters(new ErrorHandler());

  const porta = Number(process.env.PORT ?? 3000);
  await app.listen(porta);
  console.log(`[Backend] API NestJS em execução em http://localhost:${porta}/api`);
}

void bootstrap();

