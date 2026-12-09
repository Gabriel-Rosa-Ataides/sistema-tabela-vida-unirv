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
  analiseFatorChave: AnaliseFatorChaveResultado;
}

export interface AnaliseFatorChaveResultado {
  n: number;
  matrizK: { numeroTalhao: number; Ktotal: number; porFase: Record<string, number> }[];
  resumoK: { codigoFase: string; soma: number; media: number; desvioPadrao: number; erroPadrao: number; percentualKtotal: number }[];
  correlacaoEntreFases: { faseA: string; faseB: string; r: number | null }[];
  porFase: { codigoFase: string; bi: number; r: number; r2: number; intercepto: number; erroPadraoIntercepto: number; erroPadraoBi: number; tIntercepto: number | null; pIntercepto: number | null; t: number | null; p: number | null; somaQuadradosRegressao: number; somaQuadradosErro: number; somaQuadradosTotal: number; glRegressao: number; glErro: number; F: number | null; pAnova: number | null; ic95Intercepto: [number, number] | null; ic95Bi: [number, number] | null }[];
  faseCritica: string | null;
  ranking: { criterio: string; codigoFase: string; valor: number; posicao: number }[];
}

function logGamma(z: number): number {
  const coefficients = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  const shifted = z - 1;
  let x = 0.9999999999998099;
  coefficients.forEach((coefficient, index) => { x += coefficient / (shifted + index + 1); });
  const t = shifted + coefficients.length - 0.5;
  return 0.9189385332046727 + (shifted + 0.5) * Math.log(t) - t + Math.log(x);
}

function betaFraction(a: number, b: number, x: number): number {
  const qab = a + b; const qap = a + 1; const qam = a - 1; const tiny = 1e-300;
  let c = 1; let d = 1 - (qab * x) / qap; if (Math.abs(d) < tiny) d = tiny; d = 1 / d; let h = d;
  for (let m = 1; m <= 200; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2)); d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2)); d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; const delta = d * c; h *= delta; if (Math.abs(delta - 1) < 3e-14) break;
  }
  return h;
}

function betaRegularizada(x: number, a: number, b: number): number {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  const result = x < (a + 1) / (a + b + 2) ? (front * betaFraction(a, b, x)) / a : 1 - (front * betaFraction(b, a, 1 - x)) / b;
  return Math.max(0, Math.min(1, result));
}

function pBilateralT(t: number, gl: number): number {
  if (gl <= 0) return 1; return betaRegularizada(gl / (gl + t * t), gl / 2, 0.5);
}

function pCaudaF(f: number, glNumerador: number, glDenominador: number): number {
  if (glNumerador <= 0 || glDenominador <= 0 || Number.isNaN(f)) return 1;
  if (f === Number.POSITIVE_INFINITY) return 0;
  const x = (glNumerador * f) / (glNumerador * f + glDenominador);
  return Math.max(0, Math.min(1, 1 - betaRegularizada(x, glNumerador / 2, glDenominador / 2)));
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

    let coorteNormalizada = L0 > 0 ? 1000 : 0;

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
      const mortosNormalizados = !isTerminal && lxAtual > 0 ? coorteNormalizada * dxAtual / lxAtual : 0;
      const r100x = usarPlanilha
        ? (100 * mortosNormalizados) / 1000
        : (!isTerminal && base100rx > 0 ? (100 * dxAtual) / base100rx : 0);
      coorteNormalizada = Math.max(0, coorteNormalizada - mortosNormalizados);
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
    const analiseFatorChave = this.computeFactorAnalysis(tabelasPorTalhao, tabelaMedia, fases);

    return {
      usarPlanilha,
      tabelasPorTalhao,
      tabelaMedia,
      analiseFatorChave,
    };
  }

  private computeFactorAnalysis(
    tabelas: TabelaVidaTalhaoResultado[],
    media: TabelaMediaResultado,
    fases: Pick<CenarioFaseModel, 'codigoFase' | 'label' | 'ordem' | 'isTerminal'>[],
  ): AnaliseFatorChaveResultado {
    const fasesAtivas = [...fases].sort((a, b) => a.ordem - b.ordem).filter((fase) => !fase.isTerminal);
    const kTotalSoma = tabelas.reduce((total, talhao) => total + talhao.kTotal, 0);
    const matrizK = tabelas.map((talhao) => ({
      numeroTalhao: talhao.numeroTalhao,
      Ktotal: talhao.kTotal,
      porFase: Object.fromEntries(fasesAtivas.map((fase) => [fase.codigoFase, talhao.linhas.find((linha) => linha.codigoFase === fase.codigoFase)?.kx ?? 0])),
    }));
    const resumoK = fasesAtivas.map((fase) => {
      const valores = tabelas.map((talhao) => talhao.linhas.find((linha) => linha.codigoFase === fase.codigoFase)?.kx ?? 0);
      const resumo = this.calcularEstatisticas(valores);
      const soma = valores.reduce((total, valor) => total + valor, 0);
      return { codigoFase: fase.codigoFase, soma, media: resumo.media, desvioPadrao: resumo.desvioPadrao, erroPadrao: resumo.erroPadrao,
        percentualKtotal: kTotalSoma > 0 ? (soma / kTotalSoma) * 100 : 0 };
    });
    const correlacaoEntreFases: AnaliseFatorChaveResultado['correlacaoEntreFases'] = [];
    fasesAtivas.forEach((faseA, i) => fasesAtivas.slice(0, i + 1).forEach((faseB) => {
      const valoresA = tabelas.map((talhao) => talhao.linhas.find((linha) => linha.codigoFase === faseA.codigoFase)?.kx ?? 0);
      const valoresB = tabelas.map((talhao) => talhao.linhas.find((linha) => linha.codigoFase === faseB.codigoFase)?.kx ?? 0);
      correlacaoEntreFases.push({ faseA: faseA.codigoFase, faseB: faseB.codigoFase, r: faseA.codigoFase === faseB.codigoFase ? 1 : this.pearson(valoresA, valoresB) });
    }));
    const porFase = fasesAtivas.map((fase) => {
      const pares = tabelas.map((talhao) => ({ x: talhao.kTotal, y: talhao.linhas.find((linha) => linha.codigoFase === fase.codigoFase)?.kx ?? 0 }));
      const n = pares.length; const glErro = n - 2;
      const xbar = n ? pares.reduce((s, p) => s + p.x, 0) / n : 0;
      const ybar = n ? pares.reduce((s, p) => s + p.y, 0) / n : 0;
      const sxx = pares.reduce((s, p) => s + (p.x - xbar) ** 2, 0);
      const syy = pares.reduce((s, p) => s + (p.y - ybar) ** 2, 0);
      const sxy = pares.reduce((s, p) => s + (p.x - xbar) * (p.y - ybar), 0);
      const bi = sxx > 0 ? sxy / sxx : 0; const intercepto = ybar - bi * xbar;
      const r = sxx > 0 && syy > 0 ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : 0;
      const ssReg = pares.reduce((s, p) => s + (intercepto + bi * p.x - ybar) ** 2, 0);
      const ssErro = pares.reduce((s, p) => s + (p.y - (intercepto + bi * p.x)) ** 2, 0);
      const mse = glErro > 0 ? ssErro / glErro : 0;
      const f = mse > 0 ? ssReg / mse : (ssReg > 0 ? Number.POSITIVE_INFINITY : 0);
      const t = n > 2 && Math.abs(r) < 1 ? (r * Math.sqrt(glErro)) / Math.sqrt(Math.max(1e-30, 1 - r * r)) : n > 2 && Math.abs(r) === 1 ? Math.sign(r) * Number.POSITIVE_INFINITY : null;
      const erroBi = sxx > 0 && glErro > 0 ? Math.sqrt(mse / sxx) : 0;
      const erroA = sxx > 0 && glErro > 0 ? Math.sqrt(mse * (1 / n + (xbar ** 2) / sxx)) : 0;
      const tA = erroA > 0 ? intercepto / erroA : null;
      const tCritico = this.tCritico95(glErro);
      return { codigoFase: fase.codigoFase, bi, r, r2: r * r, intercepto, erroPadraoIntercepto: erroA, erroPadraoBi: erroBi, tIntercepto: tA,
        pIntercepto: tA === null ? null : (Number.isFinite(tA) ? pBilateralT(tA, glErro) : 0), t,
        p: t === null ? null : (Number.isFinite(t) ? pBilateralT(t, glErro) : 0), somaQuadradosRegressao: ssReg,
        somaQuadradosErro: ssErro, somaQuadradosTotal: syy, glRegressao: 1, glErro: Math.max(0, glErro), F: n > 2 ? f : null,
        pAnova: n > 2 ? pCaudaF(f, 1, glErro) : null,
        ic95Intercepto: sxx > 0 && glErro > 0 ? [intercepto - tCritico * erroA, intercepto + tCritico * erroA] as [number, number] : null,
        ic95Bi: sxx > 0 && glErro > 0 ? [bi - tCritico * erroBi, bi + tCritico * erroBi] as [number, number] : null };
    });
    const faseCritica = porFase.filter((fase) => fase.bi > 0).sort((a, b) => b.bi - a.bi)[0]?.codigoFase ?? null;
    const criterios: { criterio: string; valor: (fase: typeof porFase[number]) => number }[] = [
      { criterio: 'podoler_varley', valor: (fase) => fase.bi + Math.abs(fase.r) },
      { criterio: 'MIx', valor: (fase) => media.linhas.find((linha) => linha.codigoFase === fase.codigoFase)?.MIx ?? 0 },
      { criterio: 'potencial_aumento', valor: (fase) => { const sx = media.linhas.find((linha) => linha.codigoFase === fase.codigoFase)?.Sx ?? 0; return sx > 0 ? 1 / sx : 0; } },
      { criterio: 'determinacao', valor: (fase) => fase.r2 },
    ];
    const ranking = criterios.flatMap(({ criterio, valor }) => porFase.map((fase) => ({ criterio, codigoFase: fase.codigoFase, valor: valor(fase) }))
      .sort((a, b) => b.valor - a.valor).map((fase, index) => ({ ...fase, posicao: index + 1 })));
    return { n: tabelas.length, matrizK, resumoK, correlacaoEntreFases, porFase, faseCritica, ranking };
  }

  private pearson(a: number[], b: number[]): number | null {
    if (a.length !== b.length || a.length < 2) return null;
    const ma = a.reduce((s, v) => s + v, 0) / a.length; const mb = b.reduce((s, v) => s + v, 0) / b.length;
    const cov = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0);
    const va = a.reduce((s, v) => s + (v - ma) ** 2, 0); const vb = b.reduce((s, v) => s + (v - mb) ** 2, 0);
    return va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : 0;
  }

  private tCritico95(gl: number): number {
    if (gl <= 0) return 0;
    let inferior = 0;
    let superior = 20;
    for (let i = 0; i < 60; i++) {
      const meio = (inferior + superior) / 2;
      if (pBilateralT(meio, gl) > 0.05) inferior = meio;
      else superior = meio;
    }
    return (inferior + superior) / 2;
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

