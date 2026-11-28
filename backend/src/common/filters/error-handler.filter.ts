// Cobre: RN024, RNF010
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { RespostaErroPadrao } from '../../models/domain-models';
import { ApiException } from '../exceptions/api.exception';

// Filtro global que garante respostas de erro uniformes no formato { status, erro, timestamp },
// evitando vazamento de stack traces e padronizando códigos 400, 404 e 500.
@Catch()
export class ErrorHandler implements ExceptionFilter {
  public catch(exception: unknown, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const resposta = contexto.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let erro = 'Erro interno no servidor.';

    if (exception instanceof ApiException) {
      status = exception.statusCode;
      const corpo = exception.getResponse() as { erro?: string };
      erro = corpo.erro ?? exception.message;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const corpo = exception.getResponse();

      if (typeof corpo === 'string') {
        erro = corpo;
      } else if (typeof corpo === 'object' && corpo !== null) {
        const objeto = corpo as { message?: string | string[]; erro?: string };
        if (objeto.erro) {
          erro = objeto.erro;
        } else if (Array.isArray(objeto.message)) {
          erro = objeto.message.join('; ');
        } else if (typeof objeto.message === 'string') {
          erro = objeto.message;
        } else {
          erro = exception.message;
        }
      }

      if (status === HttpStatus.NOT_FOUND && erro.startsWith('Cannot ')) {
        erro = 'Recurso ou rota não encontrada.';
      }
    } else if (exception instanceof Error) {
      // Mantém o detalhe técnico no log do servidor sem expor detalhes internos ao cliente.
      console.error('[ErrorHandler] Falha inesperada:', exception.message);
    }

    const payload: RespostaErroPadrao = {
      status,
      erro,
      timestamp: new Date().toISOString(),
    };

    resposta.status(status).json(payload);
  }
}

