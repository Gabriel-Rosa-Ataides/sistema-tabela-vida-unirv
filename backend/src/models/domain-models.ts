// Cobre: RF001, RF002, RF003, RF004, RF005, RF006, RF007, RF008, RF010, RF011, RN009, RN022
// Contratos de domínio e modelos tipados compartilhados entre repositórios, serviços e controladores.

export interface UsuarioModel {
  id: number;
  nome: string;
  email: string;
  creaRegistro: string | null;
  instituicao: string;
  cargo: string;
}

export interface AreaExperimentalModel {
  id: string;
  nome: string;
  nomeCurto: string;
  descricao: string;
  dmsLat: string;
  dmsLng: string;
  latitude: number;
  longitude: number;
  areaHa: number;
}

export interface PragaModel {
  id: string;
  culturaId: string;
  nomeComum: string;
  nomeCientifico: string;
  ordem: string | null;
  faseCriticaTipica: string | null;
  descricao: string;
  imagem: string;
  fasesSugeridas: string[];
}

export interface CulturaModel {
  id: string;
  nome: string;
  nomeCientifico: string;
  familia: string;
  descricao: string;
  imagem: string;
  pragas?: PragaModel[];
}

export interface CenarioFaseModel {
  codigoFase: string;
  label: string;
  ordem: number;
  isInitial: boolean;
  isTerminal: boolean;
  isNymph: boolean;
}

export interface PontoAmostralModel {
  indiceAmostra: number;
  latitude: number;
  longitude: number;
  dataHoraColeta: string;
  observacao: string | null;
}

export interface TalhaoModel {
  id?: number;
  numeroTalhao: number;
  nome: string;
  areaExperimentalId: string | null;
  amostras: PontoAmostralModel[];
  // Matriz indexada por codigoFase -> vetor de contagens por amostra
  contagens: Record<string, number[]>;
}

export interface CenarioAnaliticoModel {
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
  fases: CenarioFaseModel[];
  talhoes: TalhaoModel[];
}

export interface RespostaErroPadrao {
  status: number;
  erro: string;
  timestamp: string;
}

