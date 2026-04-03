import { CommonModule } from '@angular/common';
import { Component, computed, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';

import { CategoriaGasto, CATEGORIAS_GASTO, Gasto, GastoCreate } from '../../core/models';
import { GastoService } from '../../core/services/data/gasto.service';

interface GastoForm {
  data: Date;
  descricao: string;
  categoria: CategoriaGasto;
  valor: number | null;
}

@Component({
  selector: 'app-gastos',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SelectModule,
    DatePickerModule,
    TableModule,
    TagModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    InputNumberModule,
    ToastModule,
    ConfirmDialogModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './gastos.component.html',
  styleUrl: './gastos.component.scss'
})
export class GastosComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  gastos = signal<Gasto[]>([]);

  filterDate = new Date();
  filterCategoria: CategoriaGasto | null = null;

  dialogVisible = false;
  editMode = false;
  editingId: string | null = null;

  form: GastoForm = this.getEmptyForm();

  categoriaOptions = CATEGORIAS_GASTO;

  filteredGastos = computed(() => {
    let result = this.gastos();

    // Filtrar por mês/ano
    if (this.filterDate) {
      const month = this.filterDate.getMonth();
      const year = this.filterDate.getFullYear();
      result = result.filter(g => {
        const date = new Date(g.data);
        return date.getMonth() === month && date.getFullYear() === year;
      });
    }

    // Filtrar por categoria
    if (this.filterCategoria) {
      result = result.filter(g => g.categoria === this.filterCategoria);
    }

    // Ordenar por data decrescente
    return result.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  });

  totalMes = computed(() => {
    return this.filteredGastos().reduce((sum, g) => sum + g.valor, 0);
  });

  constructor(
    private gastoService: GastoService,
    private messageService: MessageService,
    private confirmationService: ConfirmationService
  ) {}

  ngOnInit() {
    this.loadData();
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadData() {
    this.gastoService.getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => this.gastos.set(data));
  }

  applyFilters() {
    this.loadData();
  }

  totalPorCategoria(categoria: CategoriaGasto): number {
    return this.filteredGastos()
      .filter(g => g.categoria === categoria)
      .reduce((sum, g) => sum + g.valor, 0);
  }

  getCategoriaLabel(categoria: CategoriaGasto): string {
    const option = this.categoriaOptions.find(o => o.value === categoria);
    return option?.label || categoria;
  }

  getCategoriaSeverity(categoria: CategoriaGasto): 'info' | 'success' | 'warn' | 'danger' | 'secondary' | 'contrast' {
    const severities: Record<CategoriaGasto, 'info' | 'success' | 'warn' | 'danger' | 'secondary' | 'contrast'> = {
      empresa: 'info',
      pessoal: 'secondary'
    };
    return severities[categoria] || 'info';
  }

  getEmptyForm(): GastoForm {
    return {
      data: new Date(),
      descricao: '',
      categoria: 'empresa',
      valor: null
    };
  }

  openNew() {
    this.form = this.getEmptyForm();
    this.editMode = false;
    this.editingId = null;
    this.dialogVisible = true;
  }

  editGasto(gasto: Gasto) {
    this.form = {
      data: new Date(gasto.data),
      descricao: gasto.descricao,
      categoria: gasto.categoria,
      valor: gasto.valor
    };
    this.editMode = true;
    this.editingId = gasto.id;
    this.dialogVisible = true;
  }

  closeDialog() {
    this.dialogVisible = false;
    this.form = this.getEmptyForm();
  }

  saveGasto() {
    if (!this.form.descricao || !this.form.valor || !this.form.categoria) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Preencha todos os campos obrigatórios'
      });
      return;
    }

    const gastoData: GastoCreate = {
      data: this.form.data,
      descricao: this.form.descricao,
      categoria: this.form.categoria,
      valor: this.form.valor
    };

    if (this.editMode && this.editingId) {
      this.gastoService.update(this.editingId, gastoData)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Sucesso',
            detail: 'Gasto atualizado com sucesso'
          });
          this.closeDialog();
          this.loadData();
        });
    } else {
      this.gastoService.create(gastoData)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Sucesso',
            detail: 'Gasto cadastrado com sucesso'
          });
          this.closeDialog();
          this.loadData();
        });
    }
  }

  confirmDelete(gasto: Gasto) {
    this.confirmationService.confirm({
      message: `Deseja realmente excluir o gasto "${gasto.descricao}"?`,
      header: 'Confirmar Exclusão',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sim',
      rejectLabel: 'Não',
      accept: () => {
        this.gastoService.delete(gasto.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe(() => {
            this.loadData();
            this.messageService.add({
              severity: 'success',
              summary: 'Sucesso',
              detail: 'Gasto excluído com sucesso'
            });
          });
      }
    });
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
