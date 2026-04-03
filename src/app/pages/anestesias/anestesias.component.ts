import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';

import { AnestesiaComClinica, AnestesiaCreate, Clinica } from '../../core/models';
import { AnestesiaService } from '../../core/services/data/anestesia.service';
import { ClinicaService } from '../../core/services/data/clinica.service';

interface AnestesiaForm {
  data: Date;
  clinicaId: string;
  valor: number | null;
  observacao: string;
}

@Component({
  selector: 'app-anestesias',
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
    CheckboxModule,
    ToastModule,
    ConfirmDialogModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './anestesias.component.html',
  styleUrl: './anestesias.component.scss'
})
export class AnestesiasComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  anestesias = signal<AnestesiaComClinica[]>([]);
  clinicas = signal<Clinica[]>([]);

  filterDate = new Date();
  filterClinicaId: string | null = null;

  dialogVisible = false;
  editMode = false;
  editingId: string | null = null;

  form: AnestesiaForm = this.getEmptyForm();

  clinicaOptions = computed(() => {
    return this.clinicas()
      .filter(c => c.ativo)
      .map(c => ({
        label: c.nome,
        value: c.id
      }));
  });

  filteredAnestesias = computed(() => {
    let result = this.anestesias();

    // Filtrar por mês/ano
    if (this.filterDate) {
      const month = this.filterDate.getMonth();
      const year = this.filterDate.getFullYear();
      result = result.filter(a => {
        const date = new Date(a.data);
        return date.getMonth() === month && date.getFullYear() === year;
      });
    }

    // Filtrar por clínica
    if (this.filterClinicaId) {
      result = result.filter(a => a.clinicaId === this.filterClinicaId);
    }

    // Ordenar por data decrescente
    return result.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  });

  constructor(
    private anestesiaService: AnestesiaService,
    private clinicaService: ClinicaService,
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
    this.anestesiaService.getAllComClinica()
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => this.anestesias.set(data));

    this.clinicaService.getAll()
      .pipe(takeUntil(this.destroy$))
      .subscribe(data => this.clinicas.set(data));
  }

  applyFilters() {
    // Força reavaliação do computed
    this.loadData();
  }

  getEmptyForm(): AnestesiaForm {
    return {
      data: new Date(),
      clinicaId: '',
      valor: null,
      observacao: ''
    };
  }

  openNew() {
    this.form = this.getEmptyForm();
    this.editMode = false;
    this.editingId = null;
    this.dialogVisible = true;
  }

  editAnestesia(anestesia: AnestesiaComClinica) {
    this.form = {
      data: new Date(anestesia.data),
      clinicaId: anestesia.clinicaId,
      valor: anestesia.valor,
      observacao: anestesia.observacao || ''
    };
    this.editMode = true;
    this.editingId = anestesia.id;
    this.dialogVisible = true;
  }

  closeDialog() {
    this.dialogVisible = false;
    this.form = this.getEmptyForm();
  }

  saveAnestesia() {
    if (!this.form.clinicaId || !this.form.valor) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Preencha todos os campos obrigatórios'
      });
      return;
    }

    const anestesiaData: AnestesiaCreate = {
      data: this.form.data,
      clinicaId: this.form.clinicaId,
      valor: this.form.valor,
      observacao: this.form.observacao || undefined
    };

    if (this.editMode && this.editingId) {
      this.anestesiaService.update(this.editingId, anestesiaData)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Sucesso',
            detail: 'Anestesia atualizada com sucesso'
          });
          this.closeDialog();
          this.loadData();
        });
    } else {
      this.anestesiaService.create(anestesiaData)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.messageService.add({
            severity: 'success',
            summary: 'Sucesso',
            detail: 'Anestesia cadastrada com sucesso'
          });
          this.closeDialog();
          this.loadData();
        });
    }
  }

  confirmDelete(anestesia: AnestesiaComClinica) {
    this.confirmationService.confirm({
      message: `Deseja realmente excluir esta anestesia?`,
      header: 'Confirmar Exclusão',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sim',
      rejectLabel: 'Não',
      accept: () => {
        this.anestesiaService.delete(anestesia.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe(() => {
            this.loadData();
            this.messageService.add({
              severity: 'success',
              summary: 'Sucesso',
              detail: 'Anestesia excluída com sucesso'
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
