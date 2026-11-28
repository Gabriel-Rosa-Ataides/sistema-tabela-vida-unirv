// Cobre: RF001, RF002, RF007, RN011, RN022, RN023, RNF014
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../config/database.service';
import {
  AreaExperimentalModel,
  CulturaModel,
  PragaModel,
  UsuarioModel,
} from '../models/domain-models';

interface CulturaRow {
  id: string;
  nome: string;
  nome_cientifico: string;
  familia: string;
  descricao: string;
  imagem: string;
}

interface PragaRow {
  id: string;
  cultura_id: string;
  nome_comum: string;
  nome_cientifico: string;
  ordem: string | null;
  fase_critica_tipica: string | null;
  descricao: string;
  imagem: string;
  fases_sugeridas: unknown;
}

interface AreaRow {
  id: string;
  nome: string;
  nome_curto: string;
  descricao: string;
  dms_lat: string;
  dms_lng: string;
  latitude: string | number;
  longitude: string | number;
  area_ha: string | number;
}

interface UsuarioRow {
  id: number;
  nome: string;
  email: string;
  crea_registro: string | null;
  instituicao: string;
  cargo: string;
}

// Repositório responsável pelas consultas parametrizadas aos catálogos agronômicos no PostgreSQL.
@Injectable()
export class CatalogoRepository {
  constructor(private readonly db: DatabaseService) {}

  public async listarCulturasComPragas(): Promise<CulturaModel[]> {
    const culturasRes = await this.db.query<CulturaRow>(
      `SELECT id, nome, nome_cientifico, familia, descricao, imagem
       FROM culturas
       ORDER BY nome ASC`,
    );
    const pragasRes = await this.db.query<PragaRow>(
      `SELECT id, cultura_id, nome_comum, nome_cientifico, ordem,
              fase_critica_tipica, descricao, imagem, fases_sugeridas
       FROM pragas
       ORDER BY cultura_id ASC, nome_comum ASC`,
    );

    const pragasPorCultura = new Map<string, PragaModel[]>();
    for (const row of pragasRes.rows) {
      const praga = this.mapearPraga(row);
      const lista = pragasPorCultura.get(praga.culturaId) ?? [];
      lista.push(praga);
      pragasPorCultura.set(praga.culturaId, lista);
    }

    return culturasRes.rows.map((row) => ({
      ...this.mapearCultura(row),
      pragas: pragasPorCultura.get(row.id) ?? [],
    }));
  }

  public async buscarCulturaPorId(id: string): Promise<CulturaModel | null> {
    const culturaRes = await this.db.query<CulturaRow>(
      `SELECT id, nome, nome_cientifico, familia, descricao, imagem
       FROM culturas
       WHERE id = $1`,
      [id],
    );
    const row = culturaRes.rows[0];
    if (!row) {
      return null;
    }

    const pragasRes = await this.db.query<PragaRow>(
      `SELECT id, cultura_id, nome_comum, nome_cientifico, ordem,
              fase_critica_tipica, descricao, imagem, fases_sugeridas
       FROM pragas
       WHERE cultura_id = $1
       ORDER BY nome_comum ASC`,
      [id],
    );

    return {
      ...this.mapearCultura(row),
      pragas: pragasRes.rows.map((p) => this.mapearPraga(p)),
    };
  }

  public async buscarPragaPorId(id: string): Promise<PragaModel | null> {
    const res = await this.db.query<PragaRow>(
      `SELECT id, cultura_id, nome_comum, nome_cientifico, ordem,
              fase_critica_tipica, descricao, imagem, fases_sugeridas
       FROM pragas
       WHERE id = $1`,
      [id],
    );
    return res.rows[0] ? this.mapearPraga(res.rows[0]) : null;
  }

  public async listarAreasExperimentais(): Promise<AreaExperimentalModel[]> {
    const res = await this.db.query<AreaRow>(
      `SELECT id, nome, nome_curto, descricao, dms_lat, dms_lng,
              latitude, longitude, area_ha
       FROM areas_experimentais
       ORDER BY id ASC`,
    );

    // Converte NUMERIC do PostgreSQL (retornado como string pelo driver pg) para float64.
    return res.rows.map((row) => ({
      id: row.id,
      nome: row.nome,
      nomeCurto: row.nome_curto,
      descricao: row.descricao,
      dmsLat: row.dms_lat,
      dmsLng: row.dms_lng,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      areaHa: Number(row.area_ha),
    }));
  }

  public async listarUsuarios(): Promise<UsuarioModel[]> {
    const res = await this.db.query<UsuarioRow>(
      `SELECT id, nome, email, crea_registro, instituicao, cargo
       FROM usuarios
       ORDER BY id ASC`,
    );

    return res.rows.map((row) => ({
      id: row.id,
      nome: row.nome,
      email: row.email,
      creaRegistro: row.crea_registro,
      instituicao: row.instituicao,
      cargo: row.cargo,
    }));
  }

  private mapearCultura(row: CulturaRow): CulturaModel {
    return {
      id: row.id,
      nome: row.nome,
      nomeCientifico: row.nome_cientifico,
      familia: row.familia,
      descricao: row.descricao,
      imagem: row.imagem,
    };
  }

  private mapearPraga(row: PragaRow): PragaModel {
    return {
      id: row.id,
      culturaId: row.cultura_id,
      nomeComum: row.nome_comum,
      nomeCientifico: row.nome_cientifico,
      ordem: row.ordem,
      faseCriticaTipica: row.fase_critica_tipica,
      descricao: row.descricao,
      imagem: row.imagem,
      fasesSugeridas: this.normalizarFasesSugeridas(row.fases_sugeridas),
    };
  }

  private normalizarFasesSugeridas(valor: unknown): string[] {
    if (Array.isArray(valor)) {
      return valor.map((item) => String(item));
    }
    if (typeof valor === 'string') {
      try {
        const parsed = JSON.parse(valor);
        return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
      } catch {
        return [];
      }
    }
    return [];
  }
}

