export interface BaseKM {
  PLACA: string;
  DATA: string;
  KM_INICIAL: number;
  KM_FINAL: number;
  KM_PRODUTIVO: number;
  OPERACAO?: string;
  FROTA?: string;
}

export interface BaseCombustivel {
  PLACA: string;
  DATA: string;
  LITROS: number;
  VALOR: number;
  TIPO_COMBUSTIVEL?: string;
  CARTAO?: string;
  FROTA?: string;
}

export interface BaseVeiculo {
  PLACA: string;
  CARTAO: string;
  FROTA: string;
  CORINGA?: string;
}

export interface MergedData {
  PLACA: string;
  DATA: string;
  KM_INICIAL: number;
  KM_FINAL: number;
  KM_PRODUTIVO: number;
  LITROS: number;
  VALOR: number;
  CARTAO?: string;
  FROTA?: string;
  OPERACAO?: string;
  TIPO_COMBUSTIVEL?: string;
  KML: number;
  DISTANCE: number;
  isKMRecord?: boolean;
  CORINGA?: string;
}
