// Cobre: RN024, RNF010
import { HttpException } from '@nestjs/common';

// Exceção de domínio padronizada para erros de validação (400),
// recursos não encontrados (404) ou falhas de regra de negócio.
export class ApiException extends HttpException {
  public readonly statusCode: number;

  constructor(statusCode: number, mensagem: string) {
    super({ status: statusCode, erro: mensagem }, statusCode);
    this.statusCode = statusCode;
    this.name = 'ApiException';
  }
}

