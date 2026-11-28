// Cobre: RN022, RN023, RNF001, RNF003, RNF014
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

// Singleton gerenciado pelo container NestJS responsável pelo pool PostgreSQL,
// consultas parametrizadas ($1, $2...), transações ACID e carga automática do script.sql.
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.PGHOST ?? process.env.DB_HOST ?? '127.0.0.1',
      port: Number(process.env.PGPORT ?? process.env.DB_PORT ?? 5432),
      user: process.env.PGUSER ?? process.env.DB_USER ?? 'admin',
      password: process.env.PGPASSWORD ?? process.env.DB_PASSWORD ?? 'admin',
      database: process.env.PGDATABASE ?? process.env.DB_NAME ?? 'tabela_vida',
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
  }

  public async onModuleInit(): Promise<void> {
    // Verifica se o esquema já existe antes de aplicar a carga inicial,
    // evitando sobrescrever dados existentes a cada reinício do servidor.
    const resultado = await this.query<{ tabela: string | null }>(
      "SELECT to_regclass('public.culturas') AS tabela",
    );

    if (!resultado.rows[0]?.tabela) {
      const caminhoScript = await this.resolverCaminhoScriptSql();
      await this.executeSqlScript(caminhoScript);
    }
  }

  public async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  // Executa consultas SQL sempre parametrizadas para prevenir SQL Injection (RNF014).
  public async query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(sql, params);
  }

  // Garante atomicidade em operações multi-tabela usando BEGIN / COMMIT / ROLLBACK.
  public async withTransaction<T>(
    callback: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const resultado = await callback(client);
      await client.query('COMMIT');
      return resultado;
    } catch (erro) {
      await client.query('ROLLBACK');
      throw erro;
    } finally {
      client.release();
    }
  }

  // Executa um arquivo SQL completo (ex.: script.sql) em uma conexão dedicada.
  public async executeSqlScript(filePath: string): Promise<void> {
    const conteudoSql = await fs.readFile(filePath, 'utf8');
    const client = await this.pool.connect();
    try {
      await client.query(conteudoSql);
    } finally {
      client.release();
    }
  }

  // Procura o script.sql tanto na pasta empacotada do backend quanto na raiz de /sistema.
  public async resolverCaminhoScriptSql(): Promise<string> {
    const candidatos = [
      path.resolve(process.cwd(), 'database', 'script.sql'),
      path.resolve(process.cwd(), '..', 'script.sql'),
      path.resolve(__dirname, '..', '..', 'database', 'script.sql'),
    ];

    for (const candidato of candidatos) {
      try {
        await fs.access(candidato);
        return candidato;
      } catch {
        // Continua buscando no próximo caminho candidato.
      }
    }

    throw new Error('Arquivo script.sql não encontrado para inicialização do banco.');
  }
}

