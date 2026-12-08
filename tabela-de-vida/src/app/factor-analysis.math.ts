import { CenarioFase, PlotLifeTable } from './life-table.models';

export interface FactorPoint {
  talhao: number;
  kTotal: number;
  kx: number;
  svgX: number;
  svgY: number;
}

export interface FactorStageResult {
  codigoFase: string;
  label: string;
  mediaKx: number;
  erroPadraoKx: number;
  desvioPadraoKx: number;
  bi: number;
  intercepto: number;
  erroPadraoBi: number;
  r: number;
  r2: number;
  t: number | null;
  pCorrelacao: number | null;
  somaQuadradosRegressao: number;
  somaQuadradosErro: number;
  somaQuadradosTotal: number;
  glRegressao: number;
  glErro: number;
  quadradoMedioRegressao: number;
  quadradoMedioErro: number;
  F: number | null;
  pAnova: number | null;
  lineSvgX1: number;
  lineSvgX2: number;
  lineSvgY1: number;
  lineSvgY2: number;
  pontos: FactorPoint[];
}

export interface FactorAnalysisResult {
  n: number;
  mediaKTotal: number;
  erroPadraoKTotal: number;
  faseCritica: string | null;
  porFase: FactorStageResult[];
}

function media(valores: number[]): number {
  return valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : 0;
}

function varianciaAmostral(valores: number[], m = media(valores)): number {
  if (valores.length < 2) return 0;
  return valores.reduce((s, v) => s + (v - m) ** 2, 0) / (valores.length - 1);
}

function clampProbability(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
}

// Continued fraction used by the regularized incomplete beta function.
function betaFraction(a: number, b: number, x: number): number {
  const maxIterations = 200;
  const epsilon = 3e-14;
  const tiny = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= maxIterations; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < epsilon) break;
  }
  return h;
}

function logGamma(z: number): number {
  const coefficients = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531,
    -176.6150291621406, 12.507343278686905, -0.13857109526572012,
    9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  let x = 0.9999999999998099;
  const shifted = z - 1;
  for (let i = 0; i < coefficients.length; i++) x += coefficients[i] / (shifted + i + 1);
  const t = shifted + coefficients.length - 0.5;
  return 0.9189385332046727 + (shifted + 0.5) * Math.log(t) - t + Math.log(x);
}

function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return clampProbability((front * betaFraction(a, b, x)) / a);
  }
  return clampProbability(1 - (front * betaFraction(b, a, 1 - x)) / b);
}

function pTwoSidedT(t: number, degreesFreedom: number): number {
  if (degreesFreedom <= 0) return 1;
  const x = degreesFreedom / (degreesFreedom + t * t);
  return clampProbability(regularizedBeta(x, degreesFreedom / 2, 0.5));
}

export function twoSidedTProbability(t: number, degreesFreedom: number): number {
  return pTwoSidedT(t, degreesFreedom);
}

function pRightF(f: number, df1: number, df2: number): number {
  if (df1 <= 0 || df2 <= 0 || Number.isNaN(f)) return 1;
  if (f === Number.POSITIVE_INFINITY) return 0;
  const x = (df1 * f) / (df1 * f + df2);
  return clampProbability(1 - regularizedBeta(x, df1 / 2, df2 / 2));
}

export function computeFactorAnalysis(
  tables: PlotLifeTable[],
  phases: Pick<CenarioFase, 'codigoFase' | 'label' | 'ordem' | 'isTerminal'>[],
): FactorAnalysisResult {
  const orderedTables = [...tables].sort((a, b) => a.numeroTalhao - b.numeroTalhao);
  const kTotals = orderedTables.map((table) => table.kTotal);
  const meanKTotal = media(kTotals);
  const seKTotal = kTotals.length > 1
    ? Math.sqrt(varianciaAmostral(kTotals, meanKTotal) / kTotals.length)
    : 0;

  const perStage = [...phases]
    .sort((a, b) => a.ordem - b.ordem)
    .filter((phase) => !phase.isTerminal)
    .map((phase): FactorStageResult => {
      const pairs = orderedTables.flatMap((table) => {
        const row = table.linhas.find((line) => line.codigoFase === phase.codigoFase);
        return row && Number.isFinite(table.kTotal)
          ? [{ talhao: table.numeroTalhao, x: table.kTotal, y: row.kx }]
          : [];
      });
      const n = pairs.length;
      const xs = pairs.map((pair) => pair.x);
      const ys = pairs.map((pair) => pair.y);
      const xbar = media(xs);
      const ybar = media(ys);
      const sxx = xs.reduce((s, x) => s + (x - xbar) ** 2, 0);
      const syy = ys.reduce((s, y) => s + (y - ybar) ** 2, 0);
      const sxy = pairs.reduce((s, pair) => s + (pair.x - xbar) * (pair.y - ybar), 0);
      const bi = sxx > 0 ? sxy / sxx : 0;
      const intercepto = ybar - bi * xbar;
      const r = sxx > 0 && syy > 0 ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : 0;
      const r2 = r * r;

      const pontosBrutos = pairs.map((pair) => ({
        talhao: pair.talhao,
        kTotal: pair.x,
        kx: pair.y,
      }));
      const xsAll = [...xs, ...xs];
      const ysAll = [...ys, ...ys, ...pairs.map((pair) => intercepto + bi * pair.x)];
      const minX = Math.min(...(xsAll.length ? xsAll : [0]));
      const maxX = Math.max(...(xsAll.length ? xsAll : [1]));
      const minY = Math.min(...(ysAll.length ? ysAll : [0]));
      const maxY = Math.max(...(ysAll.length ? ysAll : [1]));
      const rangeX = maxX - minX || 1;
      const rangeY = maxY - minY || 1;
      const points = pontosBrutos.map((point) => ({
        ...point,
        svgX: 8 + ((point.kTotal - minX) / rangeX) * 84,
        svgY: 92 - ((point.kx - minY) / rangeY) * 84,
      }));
      const linhaX1 = minX;
      const linhaX2 = maxX;
      const linhaY1 = intercepto + bi * linhaX1;
      const linhaY2 = intercepto + bi * linhaX2;
      const lineSvgX1 = 8;
      const lineSvgX2 = 92;
      const lineSvgY1 = 92 - ((linhaY1 - minY) / rangeY) * 84;
      const lineSvgY2 = 92 - ((linhaY2 - minY) / rangeY) * 84;
      const ssReg = n > 0 ? pairs.reduce((sum, pair) => sum + (intercepto + bi * pair.x - ybar) ** 2, 0) : 0;
      const ssError = pairs.reduce((sum, pair) => sum + (pair.y - (intercepto + bi * pair.x)) ** 2, 0);
      const ssTotal = syy;
      const dfError = n - 2;
      const msReg = ssReg;
      const msError = dfError > 0 ? ssError / dfError : 0;
      const f = msError > 0 ? msReg / msError : (msReg > 0 ? Number.POSITIVE_INFINITY : 0);
      const t = n > 2 && Math.abs(r) < 1
        ? (r * Math.sqrt(n - 2)) / Math.sqrt(Math.max(1e-30, 1 - r2))
        : n > 2 && Math.abs(r) === 1 ? Math.sign(r) * Number.POSITIVE_INFINITY : null;
      const errorBi = sxx > 0 && dfError > 0 ? Math.sqrt(msError / sxx) : 0;
      const pCorr = t === null ? null : Math.abs(t) === Number.POSITIVE_INFINITY ? 0 : pTwoSidedT(t, dfError);
      const pAnova = n > 2 ? pRightF(f, 1, dfError) : null;

      return {
        codigoFase: phase.codigoFase,
        label: phase.label,
        mediaKx: ybar,
        erroPadraoKx: n > 1 ? Math.sqrt(varianciaAmostral(ys, ybar) / n) : 0,
        desvioPadraoKx: Math.sqrt(varianciaAmostral(ys, ybar)),
        bi,
        intercepto,
        erroPadraoBi: errorBi,
        r,
        r2,
        t,
        pCorrelacao: pCorr,
        somaQuadradosRegressao: ssReg,
        somaQuadradosErro: ssError,
        somaQuadradosTotal: ssTotal,
        glRegressao: 1,
        glErro: Math.max(0, dfError),
        quadradoMedioRegressao: msReg,
        quadradoMedioErro: msError,
        F: n > 2 ? f : null,
        pAnova,
        lineSvgX1,
        lineSvgX2,
        lineSvgY1,
        lineSvgY2,
        pontos: points,
      };
    });

  const critica = perStage.filter((stage) => stage.bi > 0).sort((a, b) => b.bi - a.bi)[0];
  return {
    n: orderedTables.length,
    mediaKTotal: meanKTotal,
    erroPadraoKTotal: seKTotal,
    faseCritica: critica?.codigoFase ?? null,
    porFase: perStage,
  };
}
