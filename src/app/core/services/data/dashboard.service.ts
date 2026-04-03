import { Injectable, inject } from '@angular/core';
import { Observable, combineLatest, map } from 'rxjs';
import { DashboardResumo, FiltrosDashboard, ResumoClinica, getValorPendente } from '../../models';
import { AnestesiaService } from './anestesia.service';
import { ClinicaService } from './clinica.service';
import { GastoService } from './gasto.service';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private anestesiaService = inject(AnestesiaService);
  private gastoService = inject(GastoService);
  private clinicaService = inject(ClinicaService);

  getResumo(filtros: FiltrosDashboard): Observable<DashboardResumo> {
    const { inicio, fim } = this.getInicioFimMes(filtros.mesAno);

    return combineLatest([
      this.anestesiaService.getAll(),
      this.gastoService.getByPeriodo(inicio, fim)
    ]).pipe(
      map(([anestesias, gastos]) => {
        // Filtrar anestesias por período
        const anestesiasFiltradas = anestesias.filter(a => {
          const data = new Date(a.data);
          return data >= inicio && data <= fim;
        });

        const totalFaturado = anestesiasFiltradas.reduce((acc, a) => acc + a.valor, 0);
        // Agora considera pagamentos parciais
        const totalPago = anestesiasFiltradas.reduce((acc, a) => acc + (a.valorPago || 0), 0);
        const totalPendente = anestesiasFiltradas.reduce((acc, a) => acc + getValorPendente(a), 0);
        const totalGastos = gastos.reduce((acc, g) => acc + g.valor, 0);
        const gastosEmpresa = gastos
          .filter(g => g.categoria === 'empresa')
          .reduce((acc, g) => acc + g.valor, 0);
        const gastosPessoal = gastos
          .filter(g => g.categoria === 'pessoal')
          .reduce((acc, g) => acc + g.valor, 0);

        const lucroLiquido = totalPago - totalGastos;

        return {
          totalFaturado,
          totalAnestesias: anestesiasFiltradas.length,
          totalPendente,
          totalPago,
          totalGastos,
          gastosEmpresa,
          gastosPessoal,
          lucroLiquido
        };
      })
    );
  }

  getResumosPorClinica(filtros: FiltrosDashboard): Observable<ResumoClinica[]> {
    const { inicio, fim } = this.getInicioFimMes(filtros.mesAno);

    return combineLatest([
      this.anestesiaService.getAll(),
      this.clinicaService.getAll()
    ]).pipe(
      map(([anestesias, clinicas]) => {
        // Filtrar anestesias por período
        const anestesiasFiltradas = anestesias.filter(a => {
          const data = new Date(a.data);
          return data >= inicio && data <= fim;
        });

        // Agrupar por clínica
        const resumoMap = new Map<string, ResumoClinica>();

        for (const anestesia of anestesiasFiltradas) {
          const clinica = clinicas.find(c => c.id === anestesia.clinicaId);
          const clinicaNome = clinica?.nome || 'Clínica não encontrada';

          if (!resumoMap.has(anestesia.clinicaId)) {
            resumoMap.set(anestesia.clinicaId, {
              clinicaId: anestesia.clinicaId,
              clinicaNome,
              quantidadeAnestesias: 0,
              valorTotal: 0,
              valorPago: 0,
              valorPendente: 0
            });
          }

          const resumo = resumoMap.get(anestesia.clinicaId)!;
          resumo.quantidadeAnestesias++;
          resumo.valorTotal += anestesia.valor;
          resumo.valorPago += (anestesia.valorPago || 0);
          resumo.valorPendente += getValorPendente(anestesia);
        }

        return Array.from(resumoMap.values()).sort((a, b) => b.valorTotal - a.valorTotal);
      })
    );
  }

  private getInicioFimMes(data: Date): { inicio: Date; fim: Date } {
    const inicio = new Date(data.getFullYear(), data.getMonth(), 1);
    const fim = new Date(data.getFullYear(), data.getMonth() + 1, 0, 23, 59, 59, 999);
    return { inicio, fim };
  }
}
