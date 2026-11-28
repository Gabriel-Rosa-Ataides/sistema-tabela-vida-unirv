// Cobre: RN023, RNF003, RNF005
import { Controller, Get, Post } from '@nestjs/common';
import { DatabaseService } from '../config/database.service';

// Controlador de infraestrutura para verificação de disponibilidade e carga inicial do PostgreSQL.
@Controller()
export class HealthController {
  constructor(private readonly db: DatabaseService) { }

  @Get()
  public raiz(): {
    servico: string;
    status: string;
    verificacao: string;
    catalogo: string;
  } {
    return {
      servico: 'Tabela de Vida Ecológica — API',
      status: 'online',
      verificacao: '/api/health',
      catalogo: '/api/catalogo/culturas',
    };
  }

  @Get('health')
  public async verificarSaude(): Promise<{
    status: string;
    banco: string;
    agora: string;
    timestamp: string;
  }> {
    const resultado = await this.db.query<{ agora: Date }>('SELECT NOW() AS agora');
    return {
      status: 'ok',
      banco: 'conectado',
      agora: new Date(resultado.rows[0].agora).toISOString(),
      timestamp: new Date().toISOString(),
    };
  }

  @Post('database/seed')
  public async restaurarBanco(): Promise<{
    status: string;
    mensagem: string;
    timestamp: string;
  }> {
    const caminhoScript = await this.db.resolverCaminhoScriptSql();
    await this.db.executeSqlScript(caminhoScript);
    return {
      status: 'ok',
      mensagem: 'Carga inicial do PostgreSQL restaurada com sucesso via script.sql.',
      timestamp: new Date().toISOString(),
    };
  }
}

