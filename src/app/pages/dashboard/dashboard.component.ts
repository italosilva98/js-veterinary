import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';

import { DashboardResumo, FiltrosDashboard, ResumoClinica } from '../../core/models';
import { DashboardService } from '../../core/services/data/dashboard.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SelectModule,
    DatePickerModule,
    CardModule,
    TableModule,
    TagModule,
    ButtonModule
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  selectedDate = new Date();
  showCards = false;

  resumo = signal<DashboardResumo>({
    totalFaturado: 0,
    totalAnestesias: 0,
    totalPendente: 0,
    totalPago: 0,
    totalGastos: 0,
    gastosEmpresa: 0,
    gastosPessoal: 0,
    lucroLiquido: 0
  });

  resumoClinicas = signal<ResumoClinica[]>([]);

  constructor(
    private dashboardService: DashboardService
  ) {}

  ngOnInit() {
    this.loadData();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadData() {
    const filtros: FiltrosDashboard = {
      mesAno: this.selectedDate
    };

    // Carregar resumo
    this.dashboardService.getResumo(filtros)
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => this.resumo.set(data));

    // Carregar resumo por clínica
    this.dashboardService.getResumosPorClinica(filtros)
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => this.resumoClinicas.set(data));
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(value);
  }

  formatDate(date: Date | string): string {
    return new Intl.DateTimeFormat('pt-BR').format(new Date(date));
  }
}
