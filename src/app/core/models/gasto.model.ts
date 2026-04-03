export type CategoriaGasto = 'pessoal' | 'empresa';

export interface Gasto {
  id: string;
  data: Date;
  categoria: CategoriaGasto;
  descricao: string;
  valor: number;
  criadoEm: Date;
  atualizadoEm: Date;
}

export type GastoCreate = Omit<Gasto, 'id' | 'criadoEm' | 'atualizadoEm'>;
export type GastoUpdate = Partial<GastoCreate>;

export const CATEGORIAS_GASTO: { label: string; value: CategoriaGasto }[] = [
  { label: 'Gasto Pessoal', value: 'pessoal' },
  { label: 'Gasto Empresa', value: 'empresa' },
];
