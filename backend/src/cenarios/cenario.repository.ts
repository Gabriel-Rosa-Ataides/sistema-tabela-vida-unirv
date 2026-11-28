// Cobre: RF003, RF004, RF005, RN005, RN006, RN007, RN022, RNF003, RNF011, RNF014
import { Injectable } from '@nestjs/common';
import { PoolClient } from 'pg';
import { DatabaseService } from '../config/database.service';
import {
  CenarioAnaliticoModel,
  CenarioFaseModel,
  PontoAmostralModel,
  TalhaoModel,
} from '../models/domain-models';

interface CenarioRow {
  id: string;
  nome: string;
  usuario_id: number | null;
  usuario_nome: string;
  cultura_id: string;
  cultura_nome: string;
  praga_id: string;
  praga_nome: string;
  area_experimental_id: string | null;
  num_talhoes: number;
  num_amostras_por_talhao: number;
  observacoes: string | null;
  ativo: boolean;
  criado_em: Date | string;
  atualizado_em: Date | string;
}

interface FaseRow {
  cenario_id: string;
  codigo_fase: string;
  label: string;
  ordem: number;
  is_initial: boolean;
  is_terminal: boolean;
  is_nymph: boolean;
}

interface TalhaoRow {
  id: number;
  cenario_id: string;
  numero_talhao: number;
  nome: string;
  area_experimental_id: string | null;
}

interface AmostraRow {
  talhao_id: number;
  indice_amostra: number;
  latitude: string | number;
  longitude: string | number;
  data_hora_coleta: string;
  observacao: string | null;
}

interface ContagemRow {
  talhao_id: number;
  indice_amostra: number;
  codigo_fase: string;
  quantidade: string | number;
}

export interface NovoCenarioPersistencia {
  id: string;
  nome: string;
  usuarioId: number | null;
  usuarioNome: string;
  culturaId: string;
  pragaId: string;
  areaExperimentalId: string;
  numTalhoes: number;
  numAmostrasPorTalhao: number;
  observacoes: string | null;
  ativo: boolean;
  fases: CenarioFaseModel[];
  talhoes: TalhaoModel[];
}

// Repositório relacional de cenários analíticos com consultas parametrizadas e transações ACID.
@Injectable()
export class CenarioRepository {
  constructor(private readonly db: DatabaseService) {}

  public async listarTodosCenariosCompletos(): Promise<CenarioAnaliticoModel[]> {
    return this.carregarCenariosCompletos();
  }

  public async buscarCenarioPorId(id: string): Promise<CenarioAnaliticoModel | null> {
    const lista = await this.carregarCenariosCompletos(id);
    return lista[0] ?? null;
  }

  public async contarCenarios(): Promise<number> {
    const res = await this.db.query<{ total: string }>(
      'SELECT COUNT(*)::text AS total FROM cenarios_analiticos',
    );
    return Number(res.rows[0]?.total ?? 0);
  }

  public async criarCenario(dados: NovoCenarioPersistencia): Promise<CenarioAnaliticoModel> {
    await this.db.withTransaction(async (client) => {
      if (dados.ativo) {
        await client.query('UPDATE cenarios_analiticos SET ativo = FALSE WHERE ativo = TRUE');
      }

      await client.query(
        `INSERT INTO cenarios_analiticos (
          id, nome, usuario_id, usuario_nome, cultura_id, praga_id,
          area_experimental_id, num_talhoes, num_amostras_por_talhao,
          observacoes, ativo
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          dados.id,
          dados.nome,
          dados.usuarioId,
          dados.usuarioNome,
          dados.culturaId,
          dados.pragaId,
          dados.areaExperimentalId,
          dados.numTalhoes,
          dados.numAmostrasPorTalhao,
          dados.observacoes,
          dados.ativo,
        ],
      );

      for (const fase of dados.fases) {
        await client.query(
          `INSERT INTO cenario_fases (
            cenario_id, codigo_fase, label, ordem, is_initial, is_terminal, is_nymph
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            dados.id,
            fase.codigoFase,
            fase.label,
            fase.ordem,
            fase.isInitial,
            fase.isTerminal,
            fase.isNymph,
          ],
        );
      }

      await this.inserirTalhoesEAmostras(client, dados.id, dados.fases, dados.talhoes);
    });

    const criado = await this.buscarCenarioPorId(dados.id);
    if (!criado) {
      throw new Error(`Falha ao recarregar cenário '${dados.id}' após criação.`);
    }
    return criado;
  }

  public async atualizarMetadados(
    id: string,
    dados: {
      nome: string;
      usuarioNome: string;
      criadoEm?: string;
      observacoes?: string | null;
      ativo?: boolean;
    },
  ): Promise<CenarioAnaliticoModel | null> {
    const atualizado = await this.db.withTransaction(async (client) => {
      if (dados.ativo === true) {
        await client.query(
          'UPDATE cenarios_analiticos SET ativo = FALSE WHERE id <> $1 AND ativo = TRUE',
          [id],
        );
      }

      const res = await client.query<{ id: string }>(
        `UPDATE cenarios_analiticos
         SET nome = $2,
             usuario_nome = $3,
             criado_em = COALESCE($4::timestamp, criado_em),
             observacoes = COALESCE($5, observacoes),
             ativo = COALESCE($6, ativo),
             atualizado_em = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id`,
        [
          id,
          dados.nome,
          dados.usuarioNome,
          dados.criadoEm ?? null,
          dados.observacoes === undefined ? null : dados.observacoes,
          dados.ativo === undefined ? null : dados.ativo,
        ],
      );

      return res.rows[0]?.id ?? null;
    });

    if (!atualizado) {
      return null;
    }
    return this.buscarCenarioPorId(id);
  }

  // Clona em uma única transação cenário, fases, talhões, amostras e contagens (RN005).
  public async duplicarCenario(
    origemId: string,
    novoId: string,
  ): Promise<CenarioAnaliticoModel | null> {
    const origem = await this.buscarCenarioPorId(origemId);
    if (!origem) {
      return null;
    }

    await this.db.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO cenarios_analiticos (
          id, nome, usuario_id, usuario_nome, cultura_id, praga_id,
          area_experimental_id, num_talhoes, num_amostras_por_talhao,
          observacoes, ativo
        )
        SELECT $2, nome || ' (Cópia)', usuario_id, usuario_nome, cultura_id, praga_id,
               area_experimental_id, num_talhoes, num_amostras_por_talhao,
               observacoes, FALSE
        FROM cenarios_analiticos
        WHERE id = $1`,
        [origemId, novoId],
      );

      await client.query(
        `INSERT INTO cenario_fases (
          cenario_id, codigo_fase, label, ordem, is_initial, is_terminal, is_nymph
        )
        SELECT $2, codigo_fase, label, ordem, is_initial, is_terminal, is_nymph
        FROM cenario_fases
        WHERE cenario_id = $1
        ORDER BY ordem ASC`,
        [origemId, novoId],
      );

      await this.inserirTalhoesEAmostras(client, novoId, origem.fases, origem.talhoes);
    });

    return this.buscarCenarioPorId(novoId);
  }

  public async excluirCenario(id: string): Promise<boolean> {
    return this.db.withTransaction(async (client) => {
      const excluido = await client.query<{ ativo: boolean }>(
        'DELETE FROM cenarios_analiticos WHERE id = $1 RETURNING ativo',
        [id],
      );
      if (excluido.rowCount === 0) {
        return false;
      }

      // Se o cenário removido era o ativo, promove o mais recente para manter um cenário ativo (RN006).
      if (excluido.rows[0].ativo) {
        await client.query(
          `UPDATE cenarios_analiticos
           SET ativo = TRUE
           WHERE id = (
             SELECT id FROM cenarios_analiticos ORDER BY criado_em DESC LIMIT 1
           )`,
        );
      }

      return true;
    });
  }

  public async atualizarValorAmostra(
    cenarioId: string,
    numeroTalhao: number,
    codigoFase: string,
    indiceAmostra: number,
    quantidade: number,
  ): Promise<'OK' | 'TALHAO_NAO_ENCONTRADO' | 'FASE_NAO_ENCONTRADA' | 'AMOSTRA_NAO_ENCONTRADA'> {
    return this.db.withTransaction(async (client) => {
      const talhaoRes = await client.query<{ id: number }>(
        'SELECT id FROM talhoes WHERE cenario_id = $1 AND numero_talhao = $2',
        [cenarioId, numeroTalhao],
      );
      const talhaoId = talhaoRes.rows[0]?.id;
      if (!talhaoId) {
        return 'TALHAO_NAO_ENCONTRADO';
      }

      const faseRes = await client.query(
        'SELECT 1 FROM cenario_fases WHERE cenario_id = $1 AND codigo_fase = $2',
        [cenarioId, codigoFase],
      );
      if (faseRes.rowCount === 0) {
        return 'FASE_NAO_ENCONTRADA';
      }

      const amostraRes = await client.query(
        'SELECT 1 FROM amostras_coleta WHERE talhao_id = $1 AND indice_amostra = $2',
        [talhaoId, indiceAmostra],
      );
      if (amostraRes.rowCount === 0) {
        return 'AMOSTRA_NAO_ENCONTRADA';
      }

      await client.query(
        `INSERT INTO contagens_fase (talhao_id, indice_amostra, codigo_fase, quantidade)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (talhao_id, indice_amostra, codigo_fase)
         DO UPDATE SET quantidade = EXCLUDED.quantidade`,
        [talhaoId, indiceAmostra, codigoFase, quantidade],
      );

      await client.query(
        'UPDATE cenarios_analiticos SET atualizado_em = CURRENT_TIMESTAMP WHERE id = $1',
        [cenarioId],
      );

      return 'OK';
    });
  }

  public async substituirTalhoesEFases(
    cenarioId: string,
    fases: CenarioFaseModel[],
    talhoes: TalhaoModel[],
  ): Promise<CenarioAnaliticoModel | null> {
    const existe = await this.db.withTransaction(async (client) => {
      const check = await client.query(
        'SELECT 1 FROM cenarios_analiticos WHERE id = $1',
        [cenarioId],
      );
      if (check.rowCount === 0) {
        return false;
      }

      await client.query('DELETE FROM cenario_fases WHERE cenario_id = $1', [cenarioId]);
      await client.query('DELETE FROM talhoes WHERE cenario_id = $1', [cenarioId]);

      for (const fase of fases) {
        await client.query(
          `INSERT INTO cenario_fases (
            cenario_id, codigo_fase, label, ordem, is_initial, is_terminal, is_nymph
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            cenarioId,
            fase.codigoFase,
            fase.label,
            fase.ordem,
            fase.isInitial,
            fase.isTerminal,
            fase.isNymph,
          ],
        );
      }

      await this.inserirTalhoesEAmostras(client, cenarioId, fases, talhoes);

      const maxAmostras = Math.max(...talhoes.map((t) => t.amostras.length));
      await client.query(
        `UPDATE cenarios_analiticos
         SET num_talhoes = $2,
             num_amostras_por_talhao = $3,
             atualizado_em = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [cenarioId, talhoes.length, maxAmostras],
      );

      return true;
    });

    if (!existe) {
      return null;
    }
    return this.buscarCenarioPorId(cenarioId);
  }

  public async moverRegiaoTalhao(
    cenarioId: string,
    numeroTalhao: number,
    areaExperimentalId: string,
    amostras: PontoAmostralModel[],
  ): Promise<CenarioAnaliticoModel | null> {
    const atualizado = await this.db.withTransaction(async (client) => {
      const talhaoRes = await client.query<{ id: number }>(
        `UPDATE talhoes
         SET area_experimental_id = $3
         WHERE cenario_id = $1 AND numero_talhao = $2
         RETURNING id`,
        [cenarioId, numeroTalhao, areaExperimentalId],
      );
      const talhaoId = talhaoRes.rows[0]?.id;
      if (!talhaoId) {
        return false;
      }

      for (const amostra of amostras) {
        await client.query(
          `UPDATE amostras_coleta
           SET latitude = $3,
               longitude = $4
           WHERE talhao_id = $1 AND indice_amostra = $2`,
          [talhaoId, amostra.indiceAmostra, amostra.latitude, amostra.longitude],
        );
      }

      await client.query(
        'UPDATE cenarios_analiticos SET atualizado_em = CURRENT_TIMESTAMP WHERE id = $1',
        [cenarioId],
      );

      return true;
    });

    if (!atualizado) {
      return null;
    }
    return this.buscarCenarioPorId(cenarioId);
  }

  private async inserirTalhoesEAmostras(
    client: PoolClient,
    cenarioId: string,
    fases: CenarioFaseModel[],
    talhoes: TalhaoModel[],
  ): Promise<void> {
    for (const talhao of talhoes) {
      const talhaoRes = await client.query<{ id: number }>(
        `INSERT INTO talhoes (cenario_id, numero_talhao, nome, area_experimental_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [cenarioId, talhao.numeroTalhao, talhao.nome, talhao.areaExperimentalId],
      );
      const talhaoId = talhaoRes.rows[0].id;

      for (const amostra of talhao.amostras) {
        await client.query(
          `INSERT INTO amostras_coleta (
            talhao_id, indice_amostra, latitude, longitude, data_hora_coleta, observacao
          ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            talhaoId,
            amostra.indiceAmostra,
            amostra.latitude,
            amostra.longitude,
            amostra.dataHoraColeta,
            amostra.observacao,
          ],
        );

        for (const fase of fases) {
          const qtd = talhao.contagens[fase.codigoFase]?.[amostra.indiceAmostra] ?? 0;
          await client.query(
            `INSERT INTO contagens_fase (talhao_id, indice_amostra, codigo_fase, quantidade)
             VALUES ($1, $2, $3, $4)`,
            [talhaoId, amostra.indiceAmostra, fase.codigoFase, qtd],
          );
        }
      }
    }
  }

  private async carregarCenariosCompletos(
    cenarioId?: string,
  ): Promise<CenarioAnaliticoModel[]> {
    const filtro = cenarioId ? 'WHERE c.id = $1' : '';
    const params = cenarioId ? [cenarioId] : [];

    const cenariosRes = await this.db.query<CenarioRow>(
      `SELECT c.id, c.nome, c.usuario_id, c.usuario_nome,
              c.cultura_id, cu.nome AS cultura_nome,
              c.praga_id, p.nome_comum AS praga_nome,
              c.area_experimental_id, c.num_talhoes, c.num_amostras_por_talhao,
              c.observacoes, c.ativo, c.criado_em, c.atualizado_em
       FROM cenarios_analiticos c
       JOIN culturas cu ON cu.id = c.cultura_id
       JOIN pragas p ON p.id = c.praga_id
       ${filtro}
       ORDER BY c.criado_em DESC`,
      params,
    );

    if (cenariosRes.rows.length === 0) {
      return [];
    }

    const ids = cenariosRes.rows.map((r) => r.id);

    const fasesRes = await this.db.query<FaseRow>(
      `SELECT cenario_id, codigo_fase, label, ordem, is_initial, is_terminal, is_nymph
       FROM cenario_fases
       WHERE cenario_id = ANY($1::varchar[])
       ORDER BY cenario_id, ordem ASC`,
      [ids],
    );

    const talhoesRes = await this.db.query<TalhaoRow>(
      `SELECT id, cenario_id, numero_talhao, nome, area_experimental_id
       FROM talhoes
       WHERE cenario_id = ANY($1::varchar[])
       ORDER BY cenario_id, numero_talhao ASC`,
      [ids],
    );

    const talhaoIds = talhoesRes.rows.map((t) => t.id);

    const amostrasRes = talhaoIds.length
      ? await this.db.query<AmostraRow>(
          `SELECT talhao_id, indice_amostra, latitude, longitude, data_hora_coleta, observacao
           FROM amostras_coleta
           WHERE talhao_id = ANY($1::int[])
           ORDER BY talhao_id, indice_amostra ASC`,
          [talhaoIds],
        )
      : { rows: [] as AmostraRow[] };

    const contagensRes = talhaoIds.length
      ? await this.db.query<ContagemRow>(
          `SELECT talhao_id, indice_amostra, codigo_fase, quantidade
           FROM contagens_fase
           WHERE talhao_id = ANY($1::int[])
           ORDER BY talhao_id, codigo_fase, indice_amostra ASC`,
          [talhaoIds],
        )
      : { rows: [] as ContagemRow[] };

    const fasesPorCenario = new Map<string, CenarioFaseModel[]>();
    for (const row of fasesRes.rows) {
      const lista = fasesPorCenario.get(row.cenario_id) ?? [];
      lista.push({
        codigoFase: row.codigo_fase,
        label: row.label,
        ordem: row.ordem,
        isInitial: row.is_initial,
        isTerminal: row.is_terminal,
        isNymph: row.is_nymph,
      });
      fasesPorCenario.set(row.cenario_id, lista);
    }

    const amostrasPorTalhao = new Map<number, PontoAmostralModel[]>();
    for (const row of amostrasRes.rows) {
      const lista = amostrasPorTalhao.get(row.talhao_id) ?? [];
      lista.push({
        indiceAmostra: row.indice_amostra,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        dataHoraColeta: row.data_hora_coleta,
        observacao: row.observacao,
      });
      amostrasPorTalhao.set(row.talhao_id, lista);
    }

    const contagensPorTalhao = new Map<number, Map<string, Map<number, number>>>();
    for (const row of contagensRes.rows) {
      let fasesMap = contagensPorTalhao.get(row.talhao_id);
      if (!fasesMap) {
        fasesMap = new Map<string, Map<number, number>>();
        contagensPorTalhao.set(row.talhao_id, fasesMap);
      }
      let amostrasMap = fasesMap.get(row.codigo_fase);
      if (!amostrasMap) {
        amostrasMap = new Map<number, number>();
        fasesMap.set(row.codigo_fase, amostrasMap);
      }
      amostrasMap.set(row.indice_amostra, Number(row.quantidade));
    }

    const talhoesPorCenario = new Map<string, TalhaoModel[]>();
    for (const row of talhoesRes.rows) {
      const fases = fasesPorCenario.get(row.cenario_id) ?? [];
      const amostras = amostrasPorTalhao.get(row.id) ?? [];
      const contagensMap = contagensPorTalhao.get(row.id);

      const contagens: Record<string, number[]> = {};
      for (const fase of fases) {
        const faseMap = contagensMap?.get(fase.codigoFase);
        contagens[fase.codigoFase] = amostras.map(
          (amostra) => faseMap?.get(amostra.indiceAmostra) ?? 0,
        );
      }

      const lista = talhoesPorCenario.get(row.cenario_id) ?? [];
      lista.push({
        id: row.id,
        numeroTalhao: row.numero_talhao,
        nome: row.nome,
        areaExperimentalId: row.area_experimental_id,
        amostras,
        contagens,
      });
      talhoesPorCenario.set(row.cenario_id, lista);
    }

    return cenariosRes.rows.map((row) => ({
      id: row.id,
      nome: row.nome,
      usuarioId: row.usuario_id,
      usuarioNome: row.usuario_nome,
      culturaId: row.cultura_id,
      culturaNome: row.cultura_nome,
      pragaId: row.praga_id,
      pragaNome: row.praga_nome,
      areaExperimentalId: row.area_experimental_id,
      numTalhoes: row.num_talhoes,
      numAmostrasPorTalhao: row.num_amostras_por_talhao,
      observacoes: row.observacoes,
      ativo: row.ativo,
      criadoEm: new Date(row.criado_em).toISOString(),
      atualizadoEm: new Date(row.atualizado_em).toISOString(),
      fases: fasesPorCenario.get(row.id) ?? [],
      talhoes: talhoesPorCenario.get(row.id) ?? [],
    }));
  }
}

