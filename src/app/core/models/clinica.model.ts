export interface Clinica {
  id: string;
  nome: string;
  contato: string;
  endereco?: string;
  ativo: boolean;
  criadoEm: Date;
  atualizadoEm: Date;
}

export type ClinicaCreate = Omit<Clinica, 'id' | 'criadoEm' | 'atualizadoEm'>;
export type ClinicaUpdate = Partial<ClinicaCreate>;
