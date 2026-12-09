// Cobre: RF010, RF011, RN010, RN015, RN016, RN017, RNF006
import {
  CenarioFase,
  MeanLifeRow,
  MeanLifeTableResult,
  PlotData,
  PlotLifeTable,
  StageLifeRow,
} from './life-table.models';

// Isola a convenção de Lx e dx da planilha dados.xlsx em uma única função.
export function extrairSeriesLxDx(somasPorFase: number[]): {
  Lx: number[];
  dx: number[];
} {
  const n = somasPorFase.length;
  const Lx = new Array<number>(n).fill(0);
  let acumulado = 0;

  for (let i = n - 1; i >= 0; i--) {
    acumulado += Math.max(0, Number(somasPorFase[i]) || 0);
    Lx[i] = acumulado;
  }

  const dx = somasPorFase.map((soma, idx) =>
    idx < n - 1 ? Math.max(0, Number(soma) || 0) : 0,
  );

  return { Lx, dx };
}

function garantirFinito(valor: number): number {
  return Number.isFinite(valor) ? valor : 0;
}

function calcularEstatisticas(valores: number[]): {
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
  const somaQuad = valores.reduce((acc, v) => acc + (v - media) ** 2, 0);
  const desvioPadrao = Math.sqrt(somaQuad / (n - 1));
  const erroPadrao = desvioPadrao / Math.sqrt(n);
  return { media, desvioPadrao, erroPadrao };
}

export function computeLifeTableForPlot(
  talhao: Pick<PlotData, 'numeroTalhao' | 'nome' | 'contagens'>,
  fases: Pick<CenarioFase, 'codigoFase' | 'label' | 'ordem' | 'isTerminal'>[],
  usarPlanilha = false,
  l0ReferenciaPlanilha?: number,
): PlotLifeTable {
  const fasesOrdenadas = [...fases].sort((a, b) => a.ordem - b.ordem);
  const somas = fasesOrdenadas.map((f) => {
    const arr = talhao.contagens[f.codigoFase] ?? [];
    return arr.reduce((acc, v) => acc + (Number(v) || 0), 0);
  });

  const { Lx, dx } = extrairSeriesLxDx(somas);
  const L0 = Lx[0] ?? 0;
  const Lfinal = Lx[Lx.length - 1] ?? 0;
  const base100rx =
    usarPlanilha && l0ReferenciaPlanilha !== undefined && l0ReferenciaPlanilha > 0
      ? l0ReferenciaPlanilha
      : L0;

  // A planilha também apresenta a coorte normalizada (1000 indivíduos):
  // Vx = Ux * dx / Lx, U(x+1) = Ux - Vx, 100rx = 100 * Vx / U0.
  let coorteNormalizada = L0 > 0 ? 1000 : 0;

  let kTotal = 0;
  let totalMortos = 0;
  let maiorK = -1;
  let faseMaiorK: string | null = null;

  const linhas: StageLifeRow[] = fasesOrdenadas.map((fase, idx) => {
    const isTerminal = idx === fasesOrdenadas.length - 1;
    const lxAtual = Lx[idx];
    const dxAtual = dx[idx];
    const sobreviventes = lxAtual - dxAtual;

    const lx = L0 > 0 ? (100 * lxAtual) / L0 : 0;
    const q100x = !isTerminal && lxAtual > 0 ? (100 * dxAtual) / lxAtual : 0;
    const mortosNormalizados = !isTerminal && lxAtual > 0 ? coorteNormalizada * dxAtual / lxAtual : 0;
    const r100x = usarPlanilha
      ? (100 * mortosNormalizados) / 1000
      : (!isTerminal && base100rx > 0 ? (100 * dxAtual) / base100rx : 0);
    coorteNormalizada = Math.max(0, coorteNormalizada - mortosNormalizados);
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
      soma: somas[idx],
      Lx: lxAtual,
      dx: dxAtual,
      lx: garantirFinito(lx),
      q100x: garantirFinito(q100x),
      r100x: garantirFinito(r100x),
      Sx: garantirFinito(Sx),
      kx: garantirFinito(kx),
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
    mortalidadeTotalPercentual: garantirFinito(mortalidadeTotalPercentual),
    kTotal: garantirFinito(kTotal),
    faseMaiorK: maiorK > 0 ? faseMaiorK : null,
    linhas,
  };
}

export function computeMeanLifeTable(
  tabelas: PlotLifeTable[],
  fases: Pick<CenarioFase, 'codigoFase' | 'label' | 'ordem'>[],
): MeanLifeTableResult {
  const n = tabelas.length;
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

  const statsLx = fasesOrdenadas.map((_, idx) =>
    calcularEstatisticas(tabelas.map((t) => t.linhas[idx]?.Lx ?? 0)),
  );
  const statsDx = fasesOrdenadas.map((_, idx) =>
    calcularEstatisticas(tabelas.map((t) => t.linhas[idx]?.dx ?? 0)),
  );

  const L0Medio = statsLx[0]?.media ?? 0;
  const LfinalMedio = statsLx[statsLx.length - 1]?.media ?? 0;

  let kTotalMedio = 0;
  let maiorK = -1;
  let faseMaiorKMedio: string | null = null;
  let maiorMI = -1;
  let faseMaiorMI: string | null = null;

  const linhas: MeanLifeRow[] = fasesOrdenadas.map((fase, idx) => {
    const isTerminal = idx === fasesOrdenadas.length - 1;
    const LxMedio = statsLx[idx].media;
    const dxMedio = isTerminal ? 0 : statsDx[idx].media;
    const sobreviventes = LxMedio - dxMedio;

    const lx = L0Medio > 0 ? (100 * LxMedio) / L0Medio : 0;
    const q100x = !isTerminal && LxMedio > 0 ? (100 * dxMedio) / LxMedio : 0;
    const r100x = !isTerminal && L0Medio > 0 ? (100 * dxMedio) / L0Medio : 0;
    const Sx = !isTerminal && LxMedio > 0 ? sobreviventes / LxMedio : 0;
    const kx =
      !isTerminal && LxMedio > 0 && sobreviventes > 0
        ? Math.log10(LxMedio) - Math.log10(sobreviventes)
        : 0;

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
      LxMedio: garantirFinito(LxMedio),
      dxMedio: garantirFinito(dxMedio),
      desvioPadraoLx: garantirFinito(statsLx[idx].desvioPadrao),
      erroPadraoLx: garantirFinito(statsLx[idx].erroPadrao),
      desvioPadraoDx: garantirFinito(statsDx[idx].desvioPadrao),
      erroPadraoDx: garantirFinito(statsDx[idx].erroPadrao),
      lx: garantirFinito(lx),
      q100x: garantirFinito(q100x),
      r100x: garantirFinito(r100x),
      Sx: garantirFinito(Sx),
      kx: garantirFinito(kx),
      MIx: garantirFinito(MIx),
      percentualMIx: garantirFinito(percentualMIx),
      isTerminal,
    };
  });

  const mortalidadeTotalMedia =
    L0Medio > 0 ? (100 * (L0Medio - LfinalMedio)) / L0Medio : 0;
  const sobrevivenciaGlobal = L0Medio > 0 ? (100 * LfinalMedio) / L0Medio : 0;

  return {
    numTalhoes: n,
    L0Medio: garantirFinito(L0Medio),
    LfinalMedio: garantirFinito(LfinalMedio),
    kTotalMedio: garantirFinito(kTotalMedio),
    mortalidadeTotalMedia: garantirFinito(mortalidadeTotalMedia),
    sobrevivenciaGlobal: garantirFinito(sobrevivenciaGlobal),
    faseMaiorKMedio: maiorK > 0 ? faseMaiorKMedio : null,
    faseMaiorMI: maiorMI > 0 ? faseMaiorMI : null,
    linhas,
  };
}

export function computeAllPlotLifeTables(
  talhoes: PlotData[],
  fases: CenarioFase[],
  usarPlanilha = false,
): PlotLifeTable[] {
  const ordenados = [...talhoes].sort((a, b) => a.numeroTalhao - b.numeroTalhao);
  const primeiro = ordenados[0];
  const l0Ref = primeiro
    ? computeLifeTableForPlot(primeiro, fases, false).L0
    : 0;

  return ordenados.map((talhao) =>
    computeLifeTableForPlot(talhao, fases, usarPlanilha, l0Ref),
  );
}

