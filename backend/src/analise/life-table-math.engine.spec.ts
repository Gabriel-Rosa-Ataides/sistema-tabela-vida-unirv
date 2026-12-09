// Cobre: RF010, RF011, RN010, RN015, RN016, RN017, RNF006
import { CenarioFaseModel, TalhaoModel } from '../models/domain-models';
import { LifeTableMathEngine } from './life-table-math.engine';

describe('LifeTableMathEngine (Validação dados.xlsx - Cenário 1)', () => {
  const engine = new LifeTableMathEngine();

  const fasesPadrao: CenarioFaseModel[] = [
    { codigoFase: 'Ov', label: 'Ovo (Ov)', ordem: 1, isInitial: true, isTerminal: false, isNymph: false },
    { codigoFase: 'N1', label: 'Ninfa 1 (N1)', ordem: 2, isInitial: false, isTerminal: false, isNymph: true },
    { codigoFase: 'N2', label: 'Ninfa 2 (N2)', ordem: 3, isInitial: false, isTerminal: false, isNymph: true },
    { codigoFase: 'N3', label: 'Ninfa 3 (N3)', ordem: 4, isInitial: false, isTerminal: false, isNymph: true },
    { codigoFase: 'N4', label: 'Ninfa 4 (N4)', ordem: 5, isInitial: false, isTerminal: false, isNymph: true },
    { codigoFase: 'Ad', label: 'Adulto (Ad)', ordem: 6, isInitial: false, isTerminal: true, isNymph: false },
  ];

  // Dados reais do Talhão 1 do Cenário 1 (planilha dados.xlsx / script.sql)
  const talhao1: Pick<TalhaoModel, 'numeroTalhao' | 'nome' | 'contagens'> = {
    numeroTalhao: 1,
    nome: 'Talhão 1',
    contagens: {
      Ov: [9, 0, 8, 6, 5, 2, 5, 0, 0, 2],
      N1: [0, 0, 0, 0, 0, 3, 0, 0, 0, 0],
      N2: [0, 0, 2, 0, 0, 0, 1, 1, 0, 0],
      N3: [1, 0, 1, 0, 2, 1, 3, 8, 0, 5],
      N4: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      Ad: [4, 4, 4, 0, 4, 4, 4, 4, 4, 4],
    },
  };

  it('deve reproduzir exatamente Lx, dx, 100qx, kx e Ktotal do Cenário 1, Talhão 1', () => {
    const resultado = engine.computeLifeTableForPlot(talhao1, fasesPadrao, false);

    expect(resultado.linhas.map((l) => l.Lx)).toEqual([101, 64, 61, 57, 36, 36]);
    expect(resultado.linhas.slice(0, 5).map((l) => l.dx)).toEqual([37, 3, 4, 21, 0]);

    const q100xEsperado = [36.6337, 4.6875, 6.5574, 36.8421, 0];
    resultado.linhas.slice(0, 5).forEach((linha, idx) => {
      expect(Number(linha.q100x.toFixed(4))).toBeCloseTo(q100xEsperado[idx], 4);
    });

    const kxEsperado = [0.1981, 0.0209, 0.0295, 0.1996, 0];
    resultado.linhas.slice(0, 5).forEach((linha, idx) => {
      expect(Number(linha.kx.toFixed(4))).toBeCloseTo(kxEsperado[idx], 4);
    });

    expect(Number(resultado.kTotal.toFixed(4))).toBeCloseTo(0.448, 4);
  });

  it('deve evitar NaN e Infinity quando todas as contagens forem zero (RN016)', () => {
    const talhaoZerado: Pick<TalhaoModel, 'numeroTalhao' | 'nome' | 'contagens'> = {
      numeroTalhao: 99,
      nome: 'Talhão Zerado',
      contagens: {
        Ov: [0, 0],
        N1: [0, 0],
        N2: [0, 0],
        N3: [0, 0],
        N4: [0, 0],
        Ad: [0, 0],
      },
    };

    const resultado = engine.computeLifeTableForPlot(talhaoZerado, fasesPadrao, false);
    expect(resultado.kTotal).toBe(0);
    for (const linha of resultado.linhas) {
      expect(Number.isFinite(linha.lx)).toBe(true);
      expect(Number.isFinite(linha.q100x)).toBe(true);
      expect(Number.isFinite(linha.r100x)).toBe(true);
      expect(Number.isFinite(linha.Sx)).toBe(true);
      expect(Number.isFinite(linha.kx)).toBe(true);
    }
  });

  it('deve calcular Tabela Média e MIx corretamente (RN017)', () => {
    const analise = engine.computeCompleteAnalysis([talhao1, talhao1], fasesPadrao, false);
    expect(analise.tabelaMedia.numTalhoes).toBe(2);
    expect(analise.tabelaMedia.L0Medio).toBe(101);
    expect(analise.tabelaMedia.LfinalMedio).toBe(36);
    expect(Number(analise.tabelaMedia.kTotalMedio.toFixed(4))).toBeCloseTo(0.448, 4);

    // Para N3 (idx 3): Lfinal=36, 100qx=36.842105... -> MIx = 36 * (36.842105 / 63.157895) = 21
    expect(analise.tabelaMedia.linhas[3].MIx).toBeCloseTo(21, 4);
  });

  it('encadeia a coorte normalizada da planilha em cada talhão, sem usar L0 de outro talhão', () => {
    const segundo = { ...talhao1, numeroTalhao: 2, contagens: {
      Ov: [10], N1: [20], N2: [5], N3: [15], N4: [0], Ad: [50],
    } };
    const resultado = engine.computeCompleteAnalysis([talhao1, segundo], fasesPadrao, true);
    const primeira = resultado.tabelasPorTalhao[0];
    const outra = resultado.tabelasPorTalhao[1];
    // Planilha: coorte U=1000; V=U*dx/Lx; rx=100*V/1000; próximo U=U-V.
    expect(primeira.linhas[0].r100x).toBeCloseTo(36.6336633663, 8);
    expect(primeira.linhas[1].r100x).toBeCloseTo(2.9702970297, 8);
    expect(outra.L0).toBe(100);
    expect(outra.linhas[0].r100x).toBeCloseTo(10, 8);
    expect(outra.linhas[1].r100x).toBeCloseTo(20, 8);
    const padrao = engine.computeCompleteAnalysis([talhao1, segundo], fasesPadrao, false);
    outra.linhas.forEach((linha, i) => expect(linha.r100x).toBeCloseTo(padrao.tabelasPorTalhao[1].linhas[i].r100x, 8));
  });

  it('calcula médias e MIx para talhões distintos e trata cadeia zerada', () => {
    const outro = { ...talhao1, numeroTalhao: 2, contagens: {
      Ov: [10], N1: [20], N2: [5], N3: [15], N4: [0], Ad: [50],
    } };
    const resultado = engine.computeCompleteAnalysis([talhao1, outro], fasesPadrao, false);
    const t1 = resultado.tabelasPorTalhao[0];
    const t2 = resultado.tabelasPorTalhao[1];
    const media = resultado.tabelaMedia;
    for (let i = 0; i < fasesPadrao.length - 1; i++) {
      const linha = media.linhas[i];
      expect(linha.LxMedio).toBeCloseTo((t1.linhas[i].Lx + t2.linhas[i].Lx) / 2, 10);
      expect(linha.dxMedio).toBeCloseTo((t1.linhas[i].dx + t2.linhas[i].dx) / 2, 10);
      const esperado = linha.q100x < 100 ? media.LfinalMedio * linha.q100x / (100 - linha.q100x) : 0;
      expect(linha.MIx).toBeCloseTo(esperado, 10);
      expect(linha.percentualMIx).toBeCloseTo(100 * esperado / media.L0Medio, 10);
    }
    const cadeiaZerada = { ...outro, contagens: { Ov: [10], N1: [0], N2: [0], N3: [0], N4: [0], Ad: [0] } };
    for (const modo of [false, true]) {
      const linhas = engine.computeLifeTableForPlot(cadeiaZerada, fasesPadrao, modo).linhas;
      for (const linha of linhas) {
        for (const valor of [linha.lx, linha.q100x, linha.r100x, linha.Sx, linha.kx]) expect(Number.isFinite(valor)).toBe(true);
      }
    }
  });
});

