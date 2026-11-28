// Cobre: RF001, RF002, RF007, RN001, RN011, RN023
// Interfaces do catálogo agronômico consumido exclusivamente do PostgreSQL via API REST.

export interface UsuarioCatalogo {
  id: number;
  nome: string;
  email: string;
  creaRegistro: string | null;
  instituicao: string;
  cargo: string;
}

export interface PragaInfo {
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

export interface CulturaInfo {
  id: string;
  nome: string;
  nomeCientifico: string;
  familia: string;
  descricao: string;
  imagem: string;
  pragas: PragaInfo[];
}

export interface UnirvExperimentalArea {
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

