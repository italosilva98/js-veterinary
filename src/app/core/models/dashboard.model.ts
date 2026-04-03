export interface DashboardResumo {
  totalFaturado: number;
  totalAnestesias: number;
  totalPendente: number;
  totalPago: number;
  totalGastos: number;
  gastosEmpresa: number;
  gastosPessoal: number;
  lucroLiquido: number;
}

export interface ResumoClinica {
  clinicaId: string;
  clinicaNome: string;
  quantidadeAnestesias: number;
  valorTotal: number;
  valorPago: number;
  valorPendente: number;
}

export interface FiltrosDashboard {
  mesAno: Date;
}
