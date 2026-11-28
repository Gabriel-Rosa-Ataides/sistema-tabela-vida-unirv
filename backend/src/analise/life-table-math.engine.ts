// Cobre: RF010, RF011, RN010, RN015, RN016, RN017, RN022, RNF006
import { Injectable } from '@nestjs/common';
import { CenarioFaseModel, TalhaoModel } from '../models/domain-models';

export interface LinhaTabelaVida {
  codigoFase: string;
  label: string;
  soma: number;
  Lx: number;
  dx: number;
  lx: number;
  q100x: number;
  r100x: number;
  Sx: number;
  kx: number;
  isTerminal: boolean;
}

export interface TabelaVidaTalhaoResultado {
  numeroTalhao: number;
  nomeTalhao: string;
  L0: number;
  Lfinal: number;
  totalMortos: number;
  mortalidadeTotalPercentual: number;
  kTotal: number;
  faseMaiorK: string | null;
  linhas: LinhaTabelaVida[];
}

export interface LinhaTabelaMedia {
  codigoFase: string;
  label: string;
  LxMedio: number;
  dxMedio: number;
  desvioPadraoLx: number;
  erroPadraoLx: number;
  desvioPadraoDx: number;
  erroPadraoDx: number;
  lx: number;
  q100x: number;
  r100x: number;
  Sx: number;
  kx: number;
  MIx: number;
  percentualMIx: number;
  isTerminal: boolean;
}

export interface TabelaMediaResultado {
  numTalhoes: number;
  L0Medio: number;
  LfinalMedio: number;
  kTotalMedio: number;
  mortalidadeTotalMedia: number;
  sobrevivenciaGlobal: number;
  faseMaiorKMedio: string | null;
  faseMaiorMI: string | null;
  linhas: LinhaTabelaMedia[];
}

export interface ResultadoAnaliseEcologica {
  usarPlanilha: boolean;
  tabelasPorTalhao: TabelaVidaTalhaoResultado[];
  tabelaMedia: TabelaMediaResultado;
}

// Motor matemático responsável pelos cálculos da Tabela de Vida Ecológica
// seguindo exatamente a convenção da planilha dados.xlsx e a RN016.
@Injectable()
export class LifeTableMathEngine {
  // Isola a definição de Lx e dx em um único ponto para facilitar eventual troca de convenção.
  public extrairSeriesLxDx(somasPorFase: number[]): {
    Lx: number[];
    dx: number[];
  } {
    const n = somasPorFase.length;
    const Lx = new Array<number>(n).fill(0);
    let acumulado = 0;

    // Lx é acumulado de trás para frente: soma[x] + soma[x+1] + ... + soma[última]
    for (let i = n - 1; i >= 0; i--) {
      acumulado += Math.max(0, Number(somasPorFase[i]) || 0);
      Lx[i] = acumulado;
    }

    // dx = soma[x] para todas as fases imaturas; a última fase (Adulto) não possui dx.
    const dx = somasPorFase.map((soma, idx) =>
      idx < n - 1 ? Math.max(0, Number(soma) || 0) : 0,
    );

    return { Lx, dx };
  }

  public computeLifeTableForPlot(
    talhao: Pick<TalhaoModel, 'numeroTalhao' | 'nome' | 'contagens'>,
    fases: Pick<CenarioFaseModel, 'codigoFase' | 'label' | 'ordem' | 'isTerminal'>[],
    usarPlanilha = false,
    l0ReferenciaPlanilha?: number,
  ): TabelaVidaTalhaoResultado {
    const fasesOrdenadas = [...fases].sort((a, b) => a.ordem - b.ordem);
    const somasPorFase = fasesOrdenadas.map((fase) => {
      const amostras = talhao.contagens[fase.codigoFase] ?? [];
      return amostras.reduce((acc, val) => acc + (Number(val) || 0), 0);
    });

    const { Lx, dx } = this.extrairSeriesLxDx(somasPorFase);
    const L0 = Lx[0] ?? 0;
    const Lfinal = Lx[Lx.length - 1] ?? 0;
    const base100rx =
      usarPlanilha && l0ReferenciaPlanilha !== undefined && l0ReferenciaPlanilha > 0
        ? l0ReferenciaPlanilha
        : L0;

    let kTotal = 0;
    let totalMortos = 0;
    let maiorK = -1;
    let faseMaiorK: string | null = null;

    const linhas: LinhaTabelaVida[] = fasesOrdenadas.map((fase, idx) => {
      const isTerminal = idx === fasesOrdenadas.length - 1;
      const lxAtual = Lx[idx];
      const dxAtual = dx[idx];

      // RN016: evita divisão por zero e log10 de valores não positivos.
      const lxPerc = L0 > 0 ? (100 * lxAtual) / L0 : 0;
      const q100x = !isTerminal && lxAtual > 0 ? (100 * dxAtual) / lxAtual : 0;
      const r100x = !isTerminal && base100rx > 0 ? (100 * dxAtual) / base100rx : 0;
      const sobreviventes = lxAtual - dxAtual;
      const Sx = !isTerminal && lxAtual > 0 ? sobreviventes / lxAtual : 0;
      const kx =
        !isTerminal && lxAtual > 0 && sobreviventes > 0
          ? Math.log10(lxAtual) - Math.log10(sobreviventes)
          : 0;

      if (!isTerminal) {
        kTotal += kx;
        totalMortos += dxAtual;
        if (kx > maiorK) {
          maiorK = kx;
          faseMaiorK = fase.codigoFase;
        }
      }

      return {
        codigoFase: fase.codigoFase,
        label: fase.label,
        soma: somasPorFase[idx],
        Lx: lxAtual,
        dx: dxAtual,
        lx: this.garantirNumeroFinito(lxPerc),
        q100x: this.garantirNumeroFinito(q100x),
        r100x: this.garantirNumeroFinito(r100x),
        Sx: this.garantirNumeroFinito(Sx),
        kx: this.garantirNumeroFinito(kx),
        isTerminal,
      };
    });

    const mortalidadeTotalPercentual = L0 > 0 ? (100 * (L0 - Lfinal)) / L0 : 0;

    return {
      numeroTalhao: talhao.numeroTalhao,
      nomeTalhao: talhao.nome,
      L0,
      Lfinal,
      totalMortos,
      mortalidadeTotalPercentual: this.garantirNumeroFinito(mortalidadeTotalPercentual),
      kTotal: this.garantirNumeroFinito(kTotal),
      faseMaiorK: maiorK > 0 ? faseMaiorK : null,
      linhas,
    };
  }

  public computeMeanLifeTable(
    tabelasTalhoes: TabelaVidaTalhaoResultado[],
    fases: Pick<CenarioFaseModel, 'codigoFase' | 'label' | 'ordem'>[],
  ): TabelaMediaResultado {
    const n = tabelasTalhoes.length;
    const fasesOrdenadas = [...fases].sort((a, b) => a.ordem - b.ordem);

    if (n === 0 || fasesOrdenadas.length === 0) {
      return {
        numTalhoes: 0,
        L0Medio: 0,
        LfinalMedio: 0,
        kTotalMedio: 0,
        mortalidadeTotalMedia: 0,
        sobrevivenciaGlobal: 0,
        faseMaiorKMedio: null,
        faseMaiorMI: null,
        linhas: [],
      };
    }

    const mediasLx = fasesOrdenadas.map((_, idx) =>
      this.calcularEstatisticas(tabelasTalhoes.map((t) => t.linhas[idx]?.Lx ?? 0)),
    );
    const mediasDx = fasesOrdenadas.map((_, idx) =>
      this.calcularEstatisticas(tabelasTalhoes.map((t) => t.linhas[idx]?.dx ?? 0)),
    );

    const L0Medio = mediasLx[0]?.media ?? 0;
    const LfinalMedio = mediasLx[mediasLx.length - 1]?.media ?? 0;

    let kTotalMedio = 0;
    let maiorK = -1;
    let faseMaiorKMedio: string | null = null;
    let maiorMI = -1;
    let faseMaiorMI: string | null = null;

    const linhas: LinhaTabelaMedia[] = fasesOrdenadas.map((fase, idx) => {
      const isTerminal = idx === fasesOrdenadas.length - 1;
      const LxMedio = mediasLx[idx].media;
      const dxMedio = isTerminal ? 0 : mediasDx[idx].media;
      const sobreviventes = LxMedio - dxMedio;

      const lx = L0Medio > 0 ? (100 * LxMedio) / L0Medio : 0;
      const q100x = !isTerminal && LxMedio > 0 ? (100 * dxMedio) / LxMedio : 0;
      const r100x = !isTerminal && L0Medio > 0 ? (100 * dxMedio) / L0Medio : 0;
      const Sx = !isTerminal && LxMedio > 0 ? sobreviventes / LxMedio : 0;
      const kx =
        !isTerminal && LxMedio > 0 && sobreviventes > 0
          ? Math.log10(LxMedio) - Math.log10(sobreviventes)
          : 0;

      // RN017: MIx = Lfinal * (100qx / (100 - 100qx)); se 100qx >= 100 então 0.
      const MIx =
        !isTerminal && q100x < 100 && q100x > 0
          ? LfinalMedio * (q100x / (100 - q100x))
          : 0;
      const percentualMIx = L0Medio > 0 ? (100 * MIx) / L0Medio : 0;

      if (!isTerminal) {
        kTotalMedio += kx;
        if (kx > maiorK) {
          maiorK = kx;
          faseMaiorKMedio = fase.codigoFase;
        }
        if (MIx > maiorMI) {
          maiorMI = MIx;
          faseMaiorMI = fase.codigoFase;
        }
      }

      return {
        codigoFase: fase.codigoFase,
        label: fase.label,
        LxMedio: this.garantirNumeroFinito(LxMedio),
        dxMedio: this.garantirNumeroFinito(dxMedio),
        desvioPadraoLx: this.garantirNumeroFinito(mediasLx[idx].desvioPadrao),
        erroPadraoLx: this.garantirNumeroFinito(mediasLx[idx].erroPadrao),
        desvioPadraoDx: this.garantirNumeroFinito(mediasDx[idx].desvioPadrao),
        erroPadraoDx: this.garantirNumeroFinito(mediasDx[idx].erroPadrao),
        lx: this.garantirNumeroFinito(lx),
        q100x: this.garantirNumeroFinito(q100x),
        r100x: this.garantirNumeroFinito(r100x),
        Sx: this.garantirNumeroFinito(Sx),
        kx: this.garantirNumeroFinito(kx),
        MIx: this.garantirNumeroFinito(MIx),
        percentualMIx: this.garantirNumeroFinito(percentualMIx),
        isTerminal,
      };
    });

    const mortalidadeTotalMedia = L0Medio > 0 ? (100 * (L0Medio - LfinalMedio)) / L0Medio : 0;
    const sobrevivenciaGlobal = L0Medio > 0 ? (100 * LfinalMedio) / L0Medio : 0;

    return {
      numTalhoes: n,
      L0Medio: this.garantirNumeroFinito(L0Medio),
      LfinalMedio: this.garantirNumeroFinito(LfinalMedio),
      kTotalMedio: this.garantirNumeroFinito(kTotalMedio),
      mortalidadeTotalMedia: this.garantirNumeroFinito(mortalidadeTotalMedia),
      sobrevivenciaGlobal: this.garantirNumeroFinito(sobrevivenciaGlobal),
      faseMaiorKMedio: maiorK > 0 ? faseMaiorKMedio : null,
      faseMaiorMI: maiorMI > 0 ? faseMaiorMI : null,
      linhas,
    };
  }

  public computeCompleteAnalysis(
    talhoes: Pick<TalhaoModel, 'numeroTalhao' | 'nome' | 'contagens'>[],
    fases: Pick<CenarioFaseModel, 'codigoFase' | 'label' | 'ordem' | 'isTerminal'>[],
    usarPlanilha = false,
  ): ResultadoAnaliseEcologica {
    const talhoesOrdenados = [...talhoes].sort((a, b) => a.numeroTalhao - b.numeroTalhao);
    const primeiroTalhao = talhoesOrdenados[0];
    const l0Referencia = primeiroTalhao
      ? this.computeLifeTableForPlot(primeiroTalhao, fases, false).L0
      : 0;

    const tabelasPorTalhao = talhoesOrdenados.map((talhao) =>
      this.computeLifeTableForPlot(talhao, fases, usarPlanilha, l0Referencia),
    );
    const tabelaMedia = this.computeMeanLifeTable(tabelasPorTalhao, fases);

    return {
      usarPlanilha,
      tabelasPorTalhao,
      tabelaMedia,
    };
  }

  private calcularEstatisticas(valores: number[]): {
    media: number;
    desvioPadrao: number;
    erroPadrao: number;
  } {
    const n = valores.length;
    if (n === 0) {
      return { media: 0, desvioPadrao: 0, erroPadrao: 0 };
    }
    const media = valores.reduce((acc, v) => acc + v, 0) / n;
    if (n < 2) {
      return { media, desvioPadrao: 0, erroPadrao: 0 };
    }
    const somaQuadrados = valores.reduce((acc, v) => acc + (v - media) ** 2, 0);
    const desvioPadrao = Math.sqrt(somaQuadrados / (n - 1));
    const erroPadrao = desvioPadrao / Math.sqrt(n);
    return { media, desvioPadrao, erroPadrao };
  }

  private garantirNumeroFinito(valor: number): number {
    return Number.isFinite(valor) ? valor : 0;
  }
}

