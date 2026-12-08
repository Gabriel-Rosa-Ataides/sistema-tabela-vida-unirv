// Cobre: RF003, RF004, RF005, RF006, RF008, RF009, RF010, RF011, RN009, RN023
// Modelos tipados de cenários analíticos, pontos amostrais e resultados da Tabela de Vida.

export interface CenarioFase {
  codigoFase: string;
  label: string;
  ordem: number;
  isInitial: boolean;
  isTerminal: boolean;
  isNymph: boolean;
}

export interface SamplePoint {
  indiceAmostra: number;
  latitude: number;
  longitude: number;
  dataHoraColeta: string;
  observacao: string | null;
}

export interface PlotData {
  id?: number;
  numeroTalhao: number;
  nome: string;
  areaExperimentalId: string | null;
  amostras: SamplePoint[];
  contagens: Record<string, number[]>;
}

export interface CenarioAnalitico {
  id: string;
  nome: string;
  usuarioId: number | null;
  usuarioNome: string;
  culturaId: string;
  culturaNome?: string;
  pragaId: string;
  pragaNome?: string;
  areaExperimentalId: string | null;
  numTalhoes: number;
  numAmostrasPorTalhao: number;
  observacoes: string | null;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  fases: CenarioFase[];
  talhoes: PlotData[];
}

export interface StageLifeRow {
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

export interface PlotLifeTable {
  numeroTalhao: number;
  nomeTalhao: string;
  L0: number;
  Lfinal: number;
  totalMortos: number;
  mortalidadeTotalPercentual: number;
  kTotal: number;
  faseMaiorK: string | null;
  linhas: StageLifeRow[];
}

export interface MeanLifeRow {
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

export interface MeanLifeTableResult {
  numTalhoes: number;
  L0Medio: number;
  LfinalMedio: number;
  kTotalMedio: number;
  mortalidadeTotalMedia: number;
  sobrevivenciaGlobal: number;
  faseMaiorKMedio: string | null;
  faseMaiorMI: string | null;
  linhas: MeanLifeRow[];
}

export type AbaSistema =
  | 'cenarios'
  | 'coleta'
  | 'tabela-vida'
  | 'tabela-media'
  | 'matriz-k'
  | 'correlacao'
  | 'grafico-fator'
  | 'ranking';

export type ModoImportacao = 'replace' | 'append' | 'single';

export interface CriarCenarioPayload {
  nome: string;
  usuarioNome: string;
  usuarioId?: number | null;
  culturaId: string;
  pragaId: string;
  areaExperimentalId?: string;
  numTalhoes: number;
  numAmostrasPorTalhao: number;
  modo: 'demo' | 'zerado';
  observacoes?: string;
  fases?: string[];
  ativo?: boolean;
}

export interface AtualizarMetadadosPayload {
  nome: string;
  usuarioNome: string;
  criadoEm?: string;
  observacoes?: string | null;
  ativo?: boolean;
}

