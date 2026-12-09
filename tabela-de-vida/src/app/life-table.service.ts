// Cobre: RF003-RF011, RN003, RN005-RN017, RN023, RNF002, RNF004
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  computeAllPlotLifeTables,
  computeMeanLifeTable,
} from './life-table.math';
import { computeFactorAnalysis } from './factor-analysis.math';
import {
  AbaSistema,
  AtualizarMetadadosPayload,
  CenarioAnalitico,
  CenarioFase,
  CriarCenarioPayload,
  MeanLifeTableResult,
  ModoImportacao,
  PlotData,
  PlotLifeTable,
  SamplePoint,
} from './life-table.models';
import { SelecaoContextService } from './selecao-context.service';

// Serviço central de estado reativo (Angular Signals) e persistência HTTP dos cenários analíticos.
@Injectable({ providedIn: 'root' })
export class LifeTableService {
  private readonly http = inject(HttpClient);
  private readonly selecaoContext = inject(SelecaoContextService);
  private readonly apiUrl = 'http://localhost:3000/api';

  public readonly cenarios = signal<CenarioAnalitico[]>([]);
  public readonly carregando = signal<boolean>(false);
  public readonly salvando = signal<boolean>(false);
  public readonly mensagemErro = signal<string | null>(null);
  public readonly mensagemSucesso = signal<string | null>(null);

  public readonly abaAtiva = signal<AbaSistema>('cenarios');
  public readonly talhaoSelecionadoNumero = signal<number>(1);
  public readonly useSpreadsheet100rx = signal<boolean>(false);

  public readonly cenarioAtivo = computed<CenarioAnalitico | null>(() => {
    const lista = this.cenarios();
    return lista.find((c) => c.ativo) ?? lista[0] ?? null;
  });

  public readonly fasesAtivas = computed<CenarioFase[]>(
    () => this.cenarioAtivo()?.fases ?? [],
  );

  public readonly talhoesAtivos = computed<PlotData[]>(
    () => this.cenarioAtivo()?.talhoes ?? [],
  );

  public readonly cenarioSemContagens = computed(() => {
    const cenario = this.cenarioAtivo();
    return !!cenario && !cenario.talhoes.some((talhao) =>
      Object.values(talhao.contagens).some((valores) => valores.some((valor) => Number(valor) > 0)),
    );
  });

  public readonly talhaoAtual = computed<PlotData | null>(() => {
    const talhoes = this.talhoesAtivos();
    const num = this.talhaoSelecionadoNumero();
    return talhoes.find((t) => t.numeroTalhao === num) ?? talhoes[0] ?? null;
  });

  public readonly plotLifeTables = computed<PlotLifeTable[]>(() =>
    computeAllPlotLifeTables(
      this.talhoesAtivos(),
      this.fasesAtivas(),
      this.useSpreadsheet100rx(),
    ),
  );

  public readonly meanLifeTable = computed<MeanLifeTableResult>(() =>
    computeMeanLifeTable(this.plotLifeTables(), this.fasesAtivas()),
  );

  public readonly factorAnalysis = computed(() =>
    computeFactorAnalysis(this.plotLifeTables(), this.fasesAtivas()),
  );

  public setUseSpreadsheet100rx(valor: boolean): void {
    this.useSpreadsheet100rx.set(valor);
  }

  public selecionarTalhao(numeroTalhao: number): void {
    this.talhaoSelecionadoNumero.set(numeroTalhao);
  }

  public navegarParaAba(aba: AbaSistema): void {
    this.abaAtiva.set(aba);
  }

  public limparMensagens(): void {
    this.mensagemErro.set(null);
    this.mensagemSucesso.set(null);
  }

  public async carregarCenariosDoBackend(): Promise<void> {
    this.carregando.set(true);
    this.mensagemErro.set(null);
    try {
      const lista = await firstValueFrom(
        this.http.get<CenarioAnalitico[]>(`${this.apiUrl}/cenarios`),
      );
      this.cenarios.set(lista);
      this.sincronizarContextoComCenarioAtivo();
    } catch (erro) {
      this.tratarErroHttp(erro, 'Não foi possível carregar os cenários do servidor.');
    } finally {
      this.carregando.set(false);
    }
  }

  public async criarCenario(payload: CriarCenarioPayload): Promise<CenarioAnalitico | null> {
    this.salvando.set(true);
    this.limparMensagens();
    try {
      const criado = await firstValueFrom(
        this.http.post<CenarioAnalitico>(`${this.apiUrl}/cenarios`, payload),
      );
      await this.carregarCenariosDoBackend();
      this.talhaoSelecionadoNumero.set(1);
      this.abaAtiva.set('coleta');
      this.mensagemSucesso.set(`Cenário '${criado.nome}' criado com sucesso.`);
      return criado;
    } catch (erro) {
      this.tratarErroHttp(erro, 'Falha ao criar cenário.');
      return null;
    } finally {
      this.salvando.set(false);
    }
  }

  public async ativarCenario(cenario: CenarioAnalitico, abrirColeta = true): Promise<void> {
    await this.atualizarMetadadosCenario(cenario.id, {
      nome: cenario.nome,
      usuarioNome: cenario.usuarioNome,
      ativo: true,
    });
    this.talhaoSelecionadoNumero.set(1);
    if (abrirColeta) {
      this.abaAtiva.set('coleta');
    }
  }

  public async atualizarMetadadosCenario(
    id: string,
    payload: AtualizarMetadadosPayload,
  ): Promise<void> {
    this.salvando.set(true);
    this.limparMensagens();
    try {
      const atualizado = await firstValueFrom(
        this.http.put<CenarioAnalitico>(`${this.apiUrl}/cenarios/${id}`, payload),
      );
      this.cenarios.update((lista) =>
        lista.map((c) => {
          if (c.id === atualizado.id) return atualizado;
          return payload.ativo ? { ...c, ativo: false } : c;
        }),
      );
      this.sincronizarContextoComCenarioAtivo();
    } catch (erro) {
      this.tratarErroHttp(erro, 'Falha ao atualizar metadados do cenário.');
    } finally {
      this.salvando.set(false);
    }
  }

  public async duplicarCenario(id: string): Promise<void> {
    this.salvando.set(true);
    this.limparMensagens();
    try {
      const copia = await firstValueFrom(
        this.http.post<CenarioAnalitico>(`${this.apiUrl}/cenarios/${id}/duplicar`, {}),
      );
      this.cenarios.update((lista) => [copia, ...lista]);
      this.mensagemSucesso.set(`Cenário duplicado: '${copia.nome}'.`);
    } catch (erro) {
      this.tratarErroHttp(erro, 'Falha ao duplicar cenário.');
    } finally {
      this.salvando.set(false);
    }
  }

  public async excluirCenario(id: string): Promise<void> {
    this.salvando.set(true);
    this.limparMensagens();
    try {
      await firstValueFrom(
        this.http.delete<{ mensagem: string }>(`${this.apiUrl}/cenarios/${id}`),
      );
      await this.carregarCenariosDoBackend();
      this.mensagemSucesso.set('Cenário excluído com sucesso.');
    } catch (erro) {
      if (erro instanceof HttpErrorResponse && erro.status === 400) {
        this.mensagemErro.set(String(erro.error?.erro ?? 'Não é possível excluir o último cenário.'));
      } else {
        this.tratarErroHttp(erro, 'Falha ao excluir cenário.');
      }
    } finally {
      this.salvando.set(false);
    }
  }

  // Atualiza imediatamente o Signal local para recálculo instantâneo e persiste via PATCH (RN014).
  public async updateSampleValue(
    numeroTalhao: number,
    codigoFase: string,
    indiceAmostra: number,
    valorBruto: number,
    persistir = true,
  ): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;

    const quantidade = Math.max(0, Math.round(Number(valorBruto) || 0));

    this.cenarios.update((lista) =>
      lista.map((c) => {
        if (c.id !== cenario.id) return c;
        return {
          ...c,
          talhoes: c.talhoes.map((t) => {
            if (t.numeroTalhao !== numeroTalhao) return t;
            const arrAtual = [...(t.contagens[codigoFase] ?? [])];
            arrAtual[indiceAmostra] = quantidade;
            return {
              ...t,
              contagens: {
                ...t.contagens,
                [codigoFase]: arrAtual,
              },
            };
          }),
        };
      }),
    );

    if (!persistir) return;
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.apiUrl}/cenarios/${cenario.id}/talhoes/${numeroTalhao}/contagem`,
          { codigoFase, indiceAmostra, quantidade },
        ),
      );
    } catch (erro) {
      this.tratarErroHttp(erro, 'Falha ao salvar contagem no banco.');
    }
  }

  public async addStage(nomeFase: string): Promise<void> {
    const cenario = this.cenarioAtivo();
    const nomeLimpo = nomeFase.trim();
    if (!cenario || !nomeLimpo) return;

    const codigoBase = this.gerarCodigoFase(nomeLimpo, cenario.fases.length);
    const usados = new Set(cenario.fases.map((f) => f.codigoFase));
    let codigo = codigoBase;
    let sufixo = 2;
    while (usados.has(codigo)) {
      codigo = `${codigoBase}${sufixo++}`;
    }

    const fasesAtuais = [...cenario.fases];
    // Insere a nova fase intermediária imediatamente antes da fase terminal (Adulto).
    const idxInsercao = Math.max(1, fasesAtuais.length - 1);
    const novaFase: CenarioFase = {
      codigoFase: codigo,
      label: nomeLimpo.includes(`(${codigo})`) ? nomeLimpo : `${nomeLimpo} (${codigo})`,
      ordem: idxInsercao + 1,
      isInitial: false,
      isTerminal: false,
      isNymph: true,
    };

    fasesAtuais.splice(idxInsercao, 0, novaFase);
    const fasesReordenadas = fasesAtuais.map((f, idx) => ({
      ...f,
      ordem: idx + 1,
      isInitial: idx === 0,
      isTerminal: idx === fasesAtuais.length - 1,
      isNymph: idx > 0 && idx < fasesAtuais.length - 1,
    }));

    const talhoesAtualizados = cenario.talhoes.map((t) => ({
      ...t,
      contagens: {
        ...t.contagens,
        [codigo]: Array(t.amostras.length).fill(0),
      },
    }));

    await this.sincronizarCenarioAtivoNoBackend(fasesReordenadas, talhoesAtualizados);
  }

  public async removeStage(codigoFase: string): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;
    if (cenario.fases.length <= 2) {
      this.mensagemErro.set('O cenário precisa manter no mínimo 2 fases de desenvolvimento.');
      return;
    }

    const fasesRestantes = cenario.fases
      .filter((f) => f.codigoFase !== codigoFase)
      .map((f, idx, arr) => ({
        ...f,
        ordem: idx + 1,
        isInitial: idx === 0,
        isTerminal: idx === arr.length - 1,
        isNymph: idx > 0 && idx < arr.length - 1,
      }));

    const talhoesAtualizados = cenario.talhoes.map((t) => {
      const { [codigoFase]: _removida, ...resto } = t.contagens;
      return { ...t, contagens: resto };
    });

    await this.sincronizarCenarioAtivoNoBackend(fasesRestantes, talhoesAtualizados);
  }

  public async addPlot(): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;
    if (cenario.talhoes.length >= 50) {
      this.mensagemErro.set('Limite máximo de 50 talhões por cenário atingido.');
      return;
    }

    const proximoNum =
      cenario.talhoes.reduce((max, t) => Math.max(max, t.numeroTalhao), 0) + 1;
    const areas = this.selecaoContext.areasUnirv();
    const areaRef =
      areas.find((a) => a.id === cenario.areaExperimentalId) ?? areas[0];
    const numAmostras = cenario.numAmostrasPorTalhao || 10;

    const amostras: SamplePoint[] = Array.from({ length: numAmostras }, (_, idx) => ({
      indiceAmostra: idx,
      latitude: Number(
        (
          (areaRef?.latitude ?? -17.7865) -
          Math.floor(idx / 5) * 0.00028 +
          (idx % 2) * 0.00005 -
          proximoNum * 0.00012
        ).toFixed(6),
      ),
      longitude: Number(
        (
          (areaRef?.longitude ?? -50.962) +
          ((idx % 5) - 2) * 0.00032 +
          (proximoNum % 3) * 0.00018
        ).toFixed(6),
      ),
      dataHoraColeta: new Date().toISOString().slice(0, 16).replace('T', ' '),
      observacao: `${areaRef?.nomeCurto ?? 'UniRV'} — Talhão ${proximoNum} — Amostra ${idx + 1}`,
    }));

    const contagens: Record<string, number[]> = {};
    for (const fase of cenario.fases) {
      contagens[fase.codigoFase] = Array(numAmostras).fill(0);
    }

    const novoTalhao: PlotData = {
      numeroTalhao: proximoNum,
      nome: `Talhão ${proximoNum}`,
      areaExperimentalId: areaRef?.id ?? cenario.areaExperimentalId,
      amostras,
      contagens,
    };

    const talhoesAtualizados = [...cenario.talhoes, novoTalhao];
    await this.sincronizarCenarioAtivoNoBackend(cenario.fases, talhoesAtualizados);
    this.talhaoSelecionadoNumero.set(proximoNum);
  }

  public async removePlot(numeroTalhao: number): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;
    if (cenario.talhoes.length <= 2) {
      this.mensagemErro.set('Cada cenário deve manter pelo menos 2 talhões (RN009).');
      return;
    }

    const talhoesAtualizados = cenario.talhoes
      .filter((t) => t.numeroTalhao !== numeroTalhao)
      .map((t, idx) => ({
        ...t,
        numeroTalhao: idx + 1,
        nome: `Talhão ${idx + 1}`,
      }));

    await this.sincronizarCenarioAtivoNoBackend(cenario.fases, talhoesAtualizados);
    this.talhaoSelecionadoNumero.set(1);
  }

  public async updateSampleCoordinate(
    numeroTalhao: number,
    indiceAmostra: number,
    latitude: number,
    longitude: number,
  ): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const talhoesAtualizados = cenario.talhoes.map((t) => {
      if (t.numeroTalhao !== numeroTalhao) return t;
      return {
        ...t,
        amostras: t.amostras.map((a) =>
          a.indiceAmostra === indiceAmostra
            ? {
                ...a,
                latitude: Number(latitude.toFixed(6)),
                longitude: Number(longitude.toFixed(6)),
              }
            : a,
        ),
      };
    });

    await this.sincronizarCenarioAtivoNoBackend(cenario.fases, talhoesAtualizados);
  }

  public async movePlotToCoordinates(
    numeroTalhao: number,
    latitude: number,
    longitude: number,
  ): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;
    this.salvando.set(true);
    this.limparMensagens();
    try {
      const atualizado = await firstValueFrom(
        this.http.post<CenarioAnalitico>(
          `${this.apiUrl}/cenarios/${cenario.id}/talhoes/${numeroTalhao}/mover-regiao`,
          { latitude, longitude },
        ),
      );
      this.cenarios.update((lista) =>
        lista.map((c) => (c.id === atualizado.id ? atualizado : c)),
      );
      this.mensagemSucesso.set(
        `Talhão ${numeroTalhao} realocado para (${latitude.toFixed(4)}, ${longitude.toFixed(4)}).`,
      );
    } catch (erro) {
      this.tratarErroHttp(erro, 'Falha ao mover região do talhão.');
    } finally {
      this.salvando.set(false);
    }
  }

  // Parser TSV/CSV/Excel flexível (TAB, ; ou espaços múltiplos) para RF009.
  public async importFromTSV(
    textoBruto: string,
    modo: ModoImportacao,
    numeroTalhaoAlvo?: number,
  ): Promise<boolean> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return false;

    const blocos = this.parsearBlocosTabular(textoBruto, cenario.fases);
    if (blocos.length === 0) {
      this.mensagemErro.set(
        'Não foi possível identificar linhas válidas com contagens numéricas.',
      );
      return false;
    }

    const areas = this.selecaoContext.areasUnirv();
    const areaPadrao =
      areas.find((a) => a.id === cenario.areaExperimentalId) ?? areas[0];

    const criarTalhaoImportado = (
      numeroTalhao: number,
      contagensBloco: Record<string, number[]>,
      amostrasOriginais?: SamplePoint[],
    ): PlotData => {
      const totalAmostras = Math.max(
        1,
        ...Object.values(contagensBloco).map((arr) => arr.length),
      );
      const amostras: SamplePoint[] = Array.from({ length: totalAmostras }, (_, idx) => {
        const existente = amostrasOriginais?.[idx];
        if (existente) return existente;
        return {
          indiceAmostra: idx,
          latitude: Number(
            (
              (areaPadrao?.latitude ?? -17.7865) -
              Math.floor(idx / 5) * 0.00028 -
              numeroTalhao * 0.00012
            ).toFixed(6),
          ),
          longitude: Number(
            (
              (areaPadrao?.longitude ?? -50.962) +
              ((idx % 5) - 2) * 0.00032
            ).toFixed(6),
          ),
          dataHoraColeta: new Date().toISOString().slice(0, 16).replace('T', ' '),
          observacao: `${areaPadrao?.nomeCurto ?? 'UniRV'} — Talhão ${numeroTalhao} — Amostra ${idx + 1}`,
        };
      });

      const contagensCompletas: Record<string, number[]> = {};
      for (const fase of cenario.fases) {
        const linha = contagensBloco[fase.codigoFase] ?? [];
        contagensCompletas[fase.codigoFase] = Array.from(
          { length: totalAmostras },
          (_, i) => Math.max(0, Math.round(linha[i] ?? 0)),
        );
      }

      return {
        numeroTalhao,
        nome: `Talhão ${numeroTalhao}`,
        areaExperimentalId: areaPadrao?.id ?? cenario.areaExperimentalId,
        amostras,
        contagens: contagensCompletas,
      };
    };

    let novosTalhoes: PlotData[] = [];
    if (modo === 'replace') {
      if (blocos.length < 2) {
        this.mensagemErro.set(
          'No modo substituir todos, informe ao menos 2 talhões separados por "# Talhão N" ou linha em branco (RN009).',
        );
        return false;
      }
      novosTalhoes = blocos.map((bloco, idx) =>
        criarTalhaoImportado(idx + 1, bloco, cenario.talhoes[idx]?.amostras),
      );
    } else if (modo === 'append') {
      const inicio = cenario.talhoes.length;
      const adicionados = blocos.map((bloco, idx) =>
        criarTalhaoImportado(inicio + idx + 1, bloco),
      );
      novosTalhoes = [...cenario.talhoes, ...adicionados];
    } else {
      const alvo = numeroTalhaoAlvo ?? this.talhaoSelecionadoNumero();
      const primeiroBloco = blocos[0];
      novosTalhoes = cenario.talhoes.map((t) =>
        t.numeroTalhao === alvo
          ? criarTalhaoImportado(t.numeroTalhao, primeiroBloco, t.amostras)
          : t,
      );
    }

    await this.sincronizarCenarioAtivoNoBackend(cenario.fases, novosTalhoes);
    this.mensagemSucesso.set('Dados importados e sincronizados com o PostgreSQL.');
    return true;
  }

  public async sincronizarCenarioAtivoNoBackend(
    fases: CenarioFase[],
    talhoes: PlotData[],
  ): Promise<void> {
    const cenario = this.cenarioAtivo();
    if (!cenario) return;
    this.salvando.set(true);
    this.limparMensagens();
    try {
      const atualizado = await firstValueFrom(
        this.http.put<CenarioAnalitico>(
          `${this.apiUrl}/cenarios/${cenario.id}/coleta`,
          {
            fases,
            talhoes: talhoes.map((t) => ({
              numeroTalhao: t.numeroTalhao,
              nome: t.nome,
              areaExperimentalId: t.areaExperimentalId,
              amostras: t.amostras,
              contagens: t.contagens,
            })),
          },
        ),
      );
      this.cenarios.update((lista) =>
        lista.map((c) => (c.id === atualizado.id ? atualizado : c)),
      );
    } catch (erro) {
      this.tratarErroHttp(erro, 'Falha ao sincronizar alterações de coleta.');
    } finally {
      this.salvando.set(false);
    }
  }

  private parsearBlocosTabular(
    texto: string,
    fases: CenarioFase[],
  ): Array<Record<string, number[]>> {
    const linhas = texto.replace(/\r\n/g, '\n').split('\n');
    const blocos: Array<Record<string, number[]>> = [];
    let blocoAtual: Record<string, number[]> = {};
    let linhasNoBloco = 0;

    const fecharBloco = () => {
      if (linhasNoBloco > 0) {
        blocos.push(blocoAtual);
        blocoAtual = {};
        linhasNoBloco = 0;
      }
    };

    for (const linhaBruta of linhas) {
      const linha = linhaBruta.trim();
      if (!linha) {
        fecharBloco();
        continue;
      }
      if (/^(#|talh[aã]o\s+\d+)/i.test(linha) && !/\t/.test(linha)) {
        fecharBloco();
        continue;
      }

      const colunas = linha.includes('\t')
        ? linha.split('\t').map((c) => c.trim())
        : linha.includes(';')
          ? linha.split(';').map((c) => c.trim())
          : linha.split(/\s+/);

      // Ignora linha de cabeçalho (ex.: "Talhão 1 | Fases | 1 | 2 | 3 ...")
      const primeiroToken = colunas[0] ?? '';
      if (/^(talh[aã]o|fases?|amostras?)$/i.test(primeiroToken) && colunas.length > 2) {
        const ehCabecalho = colunas
          .slice(1)
          .every((c) => /^(fases?|amostras?|\d+)$/i.test(c) || c === '');
        if (ehCabecalho) continue;
      }

      // Identifica a fase pela primeira coluna ou pela ordem sequencial
      let faseEncontrada = fases.find(
        (f) =>
          f.codigoFase.toLowerCase() === primeiroToken.toLowerCase() ||
          f.label.toLowerCase().startsWith(primeiroToken.toLowerCase()),
      );

      let inicioNumeros = 1;
      if (!faseEncontrada && /^\d+$/.test(primeiroToken)) {
        faseEncontrada = fases[linhasNoBloco];
        inicioNumeros = 0;
      } else if (!faseEncontrada) {
        faseEncontrada = fases[linhasNoBloco];
      }

      if (!faseEncontrada) continue;

      const numeros = colunas
        .slice(inicioNumeros)
        .filter((c) => c !== '')
        .map((c) => Number(c.replace(',', '.')))
        .filter((n) => Number.isFinite(n) && n >= 0)
        .map((n) => Math.round(n));

      if (numeros.length > 0) {
        blocoAtual[faseEncontrada.codigoFase] = numeros;
        linhasNoBloco++;
      }
    }

    fecharBloco();
    return blocos;
  }

  private gerarCodigoFase(nome: string, indice: number): string {
    const normalizado = nome.trim().toLowerCase();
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

  private sincronizarContextoComCenarioAtivo(): void {
    const ativo = this.cenarioAtivo();
    if (ativo) {
      this.selecaoContext.definirContexto(ativo.culturaId, ativo.pragaId);
    }
  }

  private tratarErroHttp(erro: unknown, fallback: string): void {
    if (erro instanceof HttpErrorResponse) {
      const msg = erro.error?.erro ?? fallback;
      this.mensagemErro.set(String(msg));
    } else {
      this.mensagemErro.set(fallback);
    }
    console.error(erro);
  }
}

