// Cobre: RF003, RF004, RF005, RN005, RN006, RN007, RN008, RN009, RN011, RN022
import { Injectable } from '@nestjs/common';
import { CatalogoRepository } from '../catalogo/catalogo.repository';
import { ApiException } from '../common/exceptions/api.exception';
import {
  AreaExperimentalModel,
  CenarioAnaliticoModel,
  CenarioFaseModel,
  PontoAmostralModel,
  TalhaoModel,
} from '../models/domain-models';
import { CenarioRepository } from './cenario.repository';
import { AtualizarContagemDto } from './dto/atualizar-contagem.dto';
import { AtualizarMetadadosDto } from './dto/atualizar-metadados.dto';
import { CriarCenarioDto } from './dto/criar-cenario.dto';
import { MoverRegiaoDto } from './dto/mover-regiao.dto';
import { SincronizarColetaDto } from './dto/sincronizar-coleta.dto';

// Serviço de negócio para gestão dos cenários analíticos, criação georreferenciada e integridade.
@Injectable()
export class CenarioService {
  constructor(
    private readonly cenarioRepository: CenarioRepository,
    private readonly catalogoRepository: CatalogoRepository,
  ) {}

  public async listarCenarios(): Promise<CenarioAnaliticoModel[]> {
    return this.cenarioRepository.listarTodosCenariosCompletos();
  }

  public async buscarCenarioPorId(id: string): Promise<CenarioAnaliticoModel> {
    const cenario = await this.cenarioRepository.buscarCenarioPorId(id);
    if (!cenario) {
      throw new ApiException(404, `Cenário '${id}' não encontrado.`);
    }
    return cenario;
  }

  public async criarCenario(dto: CriarCenarioDto): Promise<CenarioAnaliticoModel> {
    const cultura = await this.catalogoRepository.buscarCulturaPorId(dto.culturaId);
    if (!cultura) {
      throw new ApiException(404, `Cultura '${dto.culturaId}' não encontrada.`);
    }

    const praga = await this.catalogoRepository.buscarPragaPorId(dto.pragaId);
    if (!praga) {
      throw new ApiException(404, `Praga '${dto.pragaId}' não encontrada.`);
    }
    if (praga.culturaId !== cultura.id) {
      throw new ApiException(
        400,
        `A praga '${praga.nomeComum}' não pertence à cultura '${cultura.nome}'.`,
      );
    }

    const areas = await this.catalogoRepository.listarAreasExperimentais();
    if (areas.length === 0) {
      throw new ApiException(500, 'Nenhuma área experimental cadastrada no banco.');
    }

    const areaEscolhida = dto.areaExperimentalId
      ? areas.find((a) => a.id === dto.areaExperimentalId)
      : areas[0];
    if (!areaEscolhida) {
      throw new ApiException(
        404,
        `Área experimental '${dto.areaExperimentalId}' não encontrada.`,
      );
    }

    const nomesFases =
      dto.fases && dto.fases.length >= 2
        ? dto.fases.map((f) => f.trim()).filter((f) => f.length > 0)
        : praga.fasesSugeridas;

    if (nomesFases.length < 2) {
      throw new ApiException(
        400,
        'O cenário precisa de pelo menos 2 fases de desenvolvimento.',
      );
    }

    const fases = this.construirFases(nomesFases);
    const modo = dto.modo ?? 'demo';
    const dataAtual = this.formatarDataHoraColeta(new Date());

    const talhoes: TalhaoModel[] = [];
    for (let t = 1; t <= dto.numTalhoes; t++) {
      // Distribui os talhões pelas áreas experimentais quando não especificada ou alterna ao redor da área escolhida.
      const areaTalhao = dto.areaExperimentalId
        ? areaEscolhida
        : areas[(t - 1) % areas.length];

      const amostras = this.gerarAmostrasGeorreferenciadas(
        areaTalhao,
        t,
        dto.numAmostrasPorTalhao,
        dataAtual,
      );

      const contagens = this.gerarContagensIniciais(
        fases,
        dto.numAmostrasPorTalhao,
        t,
        modo,
      );

      talhoes.push({
        numeroTalhao: t,
        nome: `Talhão ${t}`,
        areaExperimentalId: areaTalhao.id,
        amostras,
        contagens,
      });
    }

    const novoId = `cen-${Date.now()}-${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0')}`;

    return this.cenarioRepository.criarCenario({
      id: novoId,
      nome: dto.nome.trim(),
      usuarioId: dto.usuarioId ?? null,
      usuarioNome: dto.usuarioNome.trim(),
      culturaId: cultura.id,
      pragaId: praga.id,
      areaExperimentalId: areaEscolhida.id,
      numTalhoes: dto.numTalhoes,
      numAmostrasPorTalhao: dto.numAmostrasPorTalhao,
      observacoes: dto.observacoes?.trim() ?? null,
      ativo: dto.ativo ?? true,
      fases,
      talhoes,
    });
  }

  public async atualizarMetadados(
    id: string,
    dto: AtualizarMetadadosDto,
  ): Promise<CenarioAnaliticoModel> {
    const atualizado = await this.cenarioRepository.atualizarMetadados(id, {
      nome: dto.nome.trim(),
      usuarioNome: dto.usuarioNome.trim(),
      criadoEm: dto.criadoEm,
      observacoes: dto.observacoes,
      ativo: dto.ativo,
    });

    if (!atualizado) {
      throw new ApiException(404, `Cenário '${id}' não encontrado.`);
    }
    return atualizado;
  }

  public async duplicarCenario(id: string): Promise<CenarioAnaliticoModel> {
    const novoId = `cen-${Date.now()}-${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0')}`;
    const duplicado = await this.cenarioRepository.duplicarCenario(id, novoId);
    if (!duplicado) {
      throw new ApiException(404, `Cenário '${id}' não encontrado para duplicação.`);
    }
    return duplicado;
  }

  public async excluirCenario(id: string): Promise<{ mensagem: string }> {
    const total = await this.cenarioRepository.contarCenarios();
    if (total <= 1) {
      throw new ApiException(
        400,
        'Não é possível excluir o último cenário cadastrado (RN006).',
      );
    }

    const removido = await this.cenarioRepository.excluirCenario(id);
    if (!removido) {
      throw new ApiException(404, `Cenário '${id}' não encontrado.`);
    }

    return { mensagem: `Cenário '${id}' excluído com sucesso.` };
  }

  public async atualizarCelulaContagem(
    cenarioId: string,
    numeroTalhao: number,
    dto: AtualizarContagemDto,
  ): Promise<{
    cenarioId: string;
    numeroTalhao: number;
    codigoFase: string;
    indiceAmostra: number;
    quantidade: number;
  }> {
    const status = await this.cenarioRepository.atualizarValorAmostra(
      cenarioId,
      numeroTalhao,
      dto.codigoFase,
      dto.indiceAmostra,
      dto.quantidade,
    );

    if (status === 'TALHAO_NAO_ENCONTRADO') {
      throw new ApiException(
        404,
        `Talhão ${numeroTalhao} não encontrado no cenário '${cenarioId}'.`,
      );
    }
    if (status === 'FASE_NAO_ENCONTRADA') {
      throw new ApiException(
        400,
        `Fase '${dto.codigoFase}' não pertence ao cenário '${cenarioId}'.`,
      );
    }
    if (status === 'AMOSTRA_NAO_ENCONTRADA') {
      throw new ApiException(
        404,
        `Amostra de índice ${dto.indiceAmostra} não encontrada no Talhão ${numeroTalhao}.`,
      );
    }

    return {
      cenarioId,
      numeroTalhao,
      codigoFase: dto.codigoFase,
      indiceAmostra: dto.indiceAmostra,
      quantidade: dto.quantidade,
    };
  }

  public async sincronizarColeta(
    cenarioId: string,
    dto: SincronizarColetaDto,
  ): Promise<CenarioAnaliticoModel> {
    if (dto.talhoes.length < 2) {
      throw new ApiException(400, 'São necessários pelo menos 2 talhões (RN009).');
    }

    const codigosFases = new Set(dto.fases.map((f) => f.codigoFase));
    if (codigosFases.size !== dto.fases.length) {
      throw new ApiException(400, 'Existem códigos de fase duplicados.');
    }

    for (const talhao of dto.talhoes) {
      const totalAmostras = talhao.amostras.length;
      if (totalAmostras < 1) {
        throw new ApiException(
          400,
          `O Talhão ${talhao.numeroTalhao} precisa de pelo menos 1 amostra (RN009).`,
        );
      }
      for (const fase of dto.fases) {
        const valores = talhao.contagens[fase.codigoFase] ?? [];
        for (let i = 0; i < totalAmostras; i++) {
          const val = valores[i] ?? 0;
          if (!Number.isInteger(val) || val < 0) {
            throw new ApiException(
              400,
              `Contagem inválida no Talhão ${talhao.numeroTalhao}, fase '${fase.codigoFase}', amostra ${i + 1}: deve ser inteiro >= 0 (RN009).`,
            );
          }
        }
      }
    }

    const atualizado = await this.cenarioRepository.substituirTalhoesEFases(
      cenarioId,
      dto.fases,
      dto.talhoes.map((t) => ({
        numeroTalhao: t.numeroTalhao,
        nome: t.nome,
        areaExperimentalId: t.areaExperimentalId ?? null,
        amostras: t.amostras.map((a) => ({
          indiceAmostra: a.indiceAmostra,
          latitude: a.latitude,
          longitude: a.longitude,
          dataHoraColeta: a.dataHoraColeta,
          observacao: a.observacao ?? null,
        })),
        contagens: t.contagens,
      })),
    );

    if (!atualizado) {
      throw new ApiException(404, `Cenário '${cenarioId}' não encontrado.`);
    }
    return atualizado;
  }

  // Translada todas as amostras do talhão preservando sua dispersão relativa
  // e associa a área experimental da UniRV mais próxima via distância de Haversine (RN012).
  public async moverRegiaoTalhao(
    cenarioId: string,
    numeroTalhao: number,
    dto: MoverRegiaoDto,
  ): Promise<CenarioAnaliticoModel> {
    const cenario = await this.buscarCenarioPorId(cenarioId);
    const talhao = cenario.talhoes.find((t) => t.numeroTalhao === numeroTalhao);
    if (!talhao) {
      throw new ApiException(
        404,
        `Talhão ${numeroTalhao} não encontrado no cenário '${cenarioId}'.`,
      );
    }
    if (talhao.amostras.length === 0) {
      throw new ApiException(
        400,
        `Talhão ${numeroTalhao} não possui amostras para transladar.`,
      );
    }

    const areas = await this.catalogoRepository.listarAreasExperimentais();
    if (areas.length === 0) {
      throw new ApiException(500, 'Nenhuma área experimental cadastrada.');
    }

    const centroLat =
      talhao.amostras.reduce((acc, a) => acc + a.latitude, 0) / talhao.amostras.length;
    const centroLng =
      talhao.amostras.reduce((acc, a) => acc + a.longitude, 0) / talhao.amostras.length;

    const deltaLat = dto.latitude - centroLat;
    const deltaLng = dto.longitude - centroLng;

    const amostrasTransladadas: PontoAmostralModel[] = talhao.amostras.map((a) => ({
      ...a,
      latitude: Number((a.latitude + deltaLat).toFixed(6)),
      longitude: Number((a.longitude + deltaLng).toFixed(6)),
    }));

    let areaMaisProxima = areas[0];
    let menorDistancia = this.calcularDistanciaHaversineKm(
      dto.latitude,
      dto.longitude,
      areas[0].latitude,
      areas[0].longitude,
    );

    for (let i = 1; i < areas.length; i++) {
      const dist = this.calcularDistanciaHaversineKm(
        dto.latitude,
        dto.longitude,
        areas[i].latitude,
        areas[i].longitude,
      );
      if (dist < menorDistancia) {
        menorDistancia = dist;
        areaMaisProxima = areas[i];
      }
    }

    const atualizado = await this.cenarioRepository.moverRegiaoTalhao(
      cenarioId,
      numeroTalhao,
      areaMaisProxima.id,
      amostrasTransladadas,
    );

    if (!atualizado) {
      throw new ApiException(404, `Cenário '${cenarioId}' não encontrado.`);
    }
    return atualizado;
  }

  private calcularDistanciaHaversineKm(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const paraRadianos = (graus: number): number => (graus * Math.PI) / 180;
    const raioTerraKm = 6371;
    const dLat = paraRadianos(lat2 - lat1);
    const dLng = paraRadianos(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(paraRadianos(lat1)) *
        Math.cos(paraRadianos(lat2)) *
        Math.sin(dLng / 2) ** 2;
    return 2 * raioTerraKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // Converte nomes legíveis (ex.: "Ovo", "Ninfa 1", "Larva L2") em códigos curtos únicos.
  private construirFases(nomes: string[]): CenarioFaseModel[] {
    const usados = new Set<string>();
    return nomes.map((nome, idx) => {
      const codigoBase = this.gerarCodigoFase(nome, idx);
      let codigo = codigoBase;
      let sufixo = 2;
      while (usados.has(codigo)) {
        codigo = `${codigoBase}${sufixo++}`;
      }
      usados.add(codigo);

      const label = nome.includes(`(${codigo})`) ? nome : `${nome} (${codigo})`;
      return {
        codigoFase: codigo,
        label,
        ordem: idx + 1,
        isInitial: idx === 0,
        isTerminal: idx === nomes.length - 1,
        isNymph: idx > 0 && idx < nomes.length - 1,
      };
    });
  }

  private gerarCodigoFase(nome: string, indice: number): string {
    const limpo = nome.trim();
    const normalizado = limpo.toLowerCase();

    if (normalizado.startsWith('ovo')) return 'Ov';
    if (normalizado.startsWith('adulto')) return 'Ad';
    if (normalizado.startsWith('pré-pupa') || normalizado.startsWith('pre-pupa')) return 'PP';
    if (normalizado.startsWith('pupa')) return 'Pu';

    const matchNinfa = normalizado.match(/ninfa\s*(\d+)/);
    if (matchNinfa) return `N${matchNinfa[1]}`;

    const matchLarva = normalizado.match(/larva\s*l?(\d+)/);
    if (matchLarva) return `L${matchLarva[1]}`;

    return `F${indice + 1}`;
  }

  private gerarAmostrasGeorreferenciadas(
    area: AreaExperimentalModel,
    numeroTalhao: number,
    numAmostras: number,
    dataHora: string,
  ): PontoAmostralModel[] {
    const amostras: PontoAmostralModel[] = [];
    for (let idx = 0; idx < numAmostras; idx++) {
      const lat = Number(
        (
          area.latitude -
          Math.floor(idx / 5) * 0.00028 +
          (idx % 2) * 0.00005 -
          numeroTalhao * 0.00012
        ).toFixed(6),
      );
      const lng = Number(
        (
          area.longitude +
          ((idx % 5) - 2) * 0.00032 +
          (numeroTalhao % 3) * 0.00018
        ).toFixed(6),
      );
      amostras.push({
        indiceAmostra: idx,
        latitude: lat,
        longitude: lng,
        dataHoraColeta: dataHora,
        observacao: `${area.nomeCurto} — Talhão ${numeroTalhao} — Amostra ${idx + 1}`,
      });
    }
    return amostras;
  }

  // Gera contagens inteiras não-negativas realistas para o modo "demo", ou zeros no modo "zerado".
  private gerarContagensIniciais(
    fases: CenarioFaseModel[],
    numAmostras: number,
    numeroTalhao: number,
    modo: 'demo' | 'zerado',
  ): Record<string, number[]> {
    const contagens: Record<string, number[]> = {};
    const totalFases = fases.length;

    for (let f = 0; f < totalFases; f++) {
      const codigo = fases[f].codigoFase;
      if (modo === 'zerado') {
        contagens[codigo] = Array(numAmostras).fill(0);
        continue;
      }

      // Perfil biológico realista: maior densidade na fase inicial e adulta acumulada,
      // com mortalidade variável nos estágios intermediários por talhão.
      const fatorFase =
        f === 0 ? 4.2 : f === totalFases - 1 ? 2.4 : Math.max(0.5, 2.2 - f * 0.35);

      const valores: number[] = [];
      for (let a = 0; a < numAmostras; a++) {
        const semente = ((numeroTalhao * 17 + f * 31 + a * 13) % 11) / 10;
        const valor = Math.max(0, Math.round(fatorFase * (0.4 + semente * 1.4)));
        valores.push(valor);
      }
      contagens[codigo] = valores;
    }

    return contagens;
  }

  private formatarDataHoraColeta(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');
    const hora = String(data.getHours()).padStart(2, '0');
    const min = String(data.getMinutes()).padStart(2, '0');
    return `${ano}-${mes}-${dia} ${hora}:${min}`;
  }
}

