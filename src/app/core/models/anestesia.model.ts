
export type MeioPagamento = 'pix' | 'dinheiro';

export const MEIOS_PAGAMENTO = [
  { label: 'PIX', value: 'pix' as MeioPagamento },
  { label: 'Dinheiro', value: 'dinheiro' as MeioPagamento }
];

export interface Anestesia {
  id: string;
  data: Date;
  clinicaId: string;
  valor: number;
  valorPago?: number; // Valor já pago (permite pagamento parcial)
  dataPagamento?: Date; // Data do último pagamento
  meioPagamento?: MeioPagamento; // Meio de pagamento (pix ou dinheiro)
  observacao?: string;
  criadoEm: Date;
  atualizadoEm: Date;
}

// Helper para calcular valor pendente de uma anestesia
export function getValorPendente(anestesia: Anestesia): number {
  return anestesia.valor - (anestesia.valorPago || 0);
}

// Helper para verificar se está totalmente paga
export function isAnestesiaPaga(anestesia: Anestesia): boolean {
  return (anestesia.valorPago || 0) >= anestesia.valor;
}

export type AnestesiaCreate = Omit<Anestesia, 'id' | 'criadoEm' | 'atualizadoEm'>;
export type AnestesiaUpdate = Partial<AnestesiaCreate>;

export interface AnestesiaComClinica extends Anestesia {
  clinicaNome: string;
}
