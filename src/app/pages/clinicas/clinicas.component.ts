import { CommonModule } from '@angular/common';
import { Component, computed, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, forkJoin, Subject, takeUntil } from 'rxjs';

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
import { ToggleSwitchModule } from 'primeng/toggleswitch';

import { Anestesia, AnestesiaCreate, Clinica, ClinicaCreate, getValorPendente } from '../../core/models';
import { AnestesiaService } from '../../core/services/data/anestesia.service';
import { ClinicaService } from '../../core/services/data/clinica.service';

interface HistoricoMes {
  mesAno: string;
  mesNome: string;
  totalAnestesias: number;
  valorTotal: number;
  valorPago: number;
  valorPendente: number;
}

interface ResumoClinica {
  clinica: Clinica;
  totalAnestesias: number;
  valorTotal: number;
  valorPago: number;
  valorPendente: number;
  historicoMensal: HistoricoMes[];
}

interface AnestesiaForm {
  data: Date;
  valor: number | null;
  observacao: string;
  pago: boolean;
}

@Component({
  selector: 'app-clinicas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TagModule,
    ButtonModule,
    ConfirmDialogModule,
    DatePickerModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    ToggleSwitchModule,
    ToastModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './clinicas.component.html',
  styleUrls: ['./clinicas.component.scss']
})
export class ClinicasComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  clinicas = signal<Clinica[]>([]);
  anestesias = signal<Anestesia[]>([]);

  // Filtros
  mostrarInativas = signal(false);
  clinicaSelecionada = signal<string | null>(null);

  // Dialog de cadastro
  dialogVisible = false;
  editingClinica: Clinica | null = null;
  clinicaForm = {
    nome: '',
    contato: '',
    ativo: true
  };

  // Resumos calculados
  resumosClinicas = computed<ResumoClinica[]>(() => {
    const mesesNomes = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
    ];

    return this.clinicas()
      .filter(c => this.mostrarInativas() || c.ativo)
      .filter(c => !this.clinicaSelecionada() || c.id === this.clinicaSelecionada())
      .map(clinica => {
        const anestesiasClinica = this.anestesias().filter(a => a.clinicaId === clinica.id);

        // Calcular totais
        const totalAnestesias = anestesiasClinica.length;
        const valorTotal = anestesiasClinica.reduce((sum, a) => sum + a.valor, 0);
        const valorPago = anestesiasClinica.reduce((sum, a) => sum + (a.valorPago || 0), 0);
        const valorPendente = anestesiasClinica.reduce((sum, a) => sum + getValorPendente(a), 0);

        // Agrupar por mês
        const historicoMap = new Map<string, HistoricoMes>();

        anestesiasClinica.forEach(a => {
          const data = new Date(a.data);
          const mes = data.getMonth();
          const ano = data.getFullYear();
          const mesAno = `${ano}-${String(mes + 1).padStart(2, '0')}`;

          if (!historicoMap.has(mesAno)) {
            historicoMap.set(mesAno, {
              mesAno,
              mesNome: `${mesesNomes[mes]}/${ano}`,
              totalAnestesias: 0,
              valorTotal: 0,
              valorPago: 0,
              valorPendente: 0
            });
          }

          const hist = historicoMap.get(mesAno)!;
          hist.totalAnestesias++;
          hist.valorTotal += a.valor;
          hist.valorPago += (a.valorPago || 0);
          hist.valorPendente += getValorPendente(a);
        });

        // Ordenar por mês (mais recente primeiro)
        const historicoMensal = Array.from(historicoMap.values())
          .sort((a, b) => b.mesAno.localeCompare(a.mesAno));

        return {
          clinica,
          totalAnestesias,
          valorTotal,
          valorPago,
          valorPendente,
          historicoMensal
        };
      })
      .sort((a, b) => b.valorTotal - a.valorTotal);
  });

  // Totais gerais
  totaisGerais = computed(() => {
    const resumos = this.resumosClinicas();
    return {
      totalClinicas: resumos.length,
      totalAnestesias: resumos.reduce((sum, r) => sum + r.totalAnestesias, 0),
      valorTotal: resumos.reduce((sum, r) => sum + r.valorTotal, 0),
      valorPago: resumos.reduce((sum, r) => sum + r.valorPago, 0),
      valorPendente: resumos.reduce((sum, r) => sum + r.valorPendente, 0)
    };
  });

  clinicaOptions = computed(() => {
    return [
      { label: 'Todas as Clínicas', value: null },
      ...this.clinicas()
        .filter(c => this.mostrarInativas() || c.ativo)
        .map(c => ({ label: c.nome, value: c.id }))
    ];
  });

  // Clínica expandida para ver histórico
  clinicaExpandida = signal<string | null>(null);

  // Dialog de anestesia
  anestesiaDialogVisible = false;
  anestesiaEditMode = false;
  anestesiaEditingId: string | null = null;
  anestesiaClinicaId: string | null = null;
  anestesiaClinicaNome: string = '';
  anestesiaForm: AnestesiaForm = this.getEmptyAnestesiaForm();

  // Dialog de histórico completo
  historicoDialogVisible = false;
  historicoClinica: ResumoClinica | null = null;

  // Computed para anestesias da clínica selecionada no histórico
  anestesiasHistorico = computed(() => {
    if (!this.historicoClinica) return [];
    return this.anestesias()
      .filter(a => a.clinicaId === this.historicoClinica!.clinica.id)
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  });

  constructor(
    private clinicaService: ClinicaService,
    private anestesiaService: AnestesiaService,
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
    forkJoin({
      clinicas: this.clinicaService.getAll(),
      anestesias: this.anestesiaService.getAll()
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ clinicas, anestesias }) => {
        this.clinicas.set(clinicas);
        this.anestesias.set(anestesias);
      });
  }

  toggleClinica(clinicaId: string) {
    if (this.clinicaExpandida() === clinicaId) {
      this.clinicaExpandida.set(null);
    } else {
      this.clinicaExpandida.set(clinicaId);
    }
  }

  getPercentualPago(resumo: ResumoClinica): number {
    if (resumo.valorTotal === 0) return 100;
    return Math.round((resumo.valorPago / resumo.valorTotal) * 100);
  }

  // Métodos do Dialog
  openNewDialog() {
    this.editingClinica = null;
    this.clinicaForm = { nome: '', contato: '', ativo: true };
    this.dialogVisible = true;
  }

  openEditDialog(clinica: Clinica, event: Event) {
    event.stopPropagation();
    this.editingClinica = clinica;
    this.clinicaForm = {
      nome: clinica.nome,
      contato: clinica.contato || '',
      ativo: clinica.ativo
    };
    this.dialogVisible = true;
  }

  closeDialog() {
    this.dialogVisible = false;
    this.editingClinica = null;
    this.clinicaForm = { nome: '', contato: '', ativo: true };
  }

  async saveClinica() {
    if (!this.clinicaForm.nome.trim()) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Informe o nome da clínica'
      });
      return;
    }

    try {
      if (this.editingClinica) {
        // Editando
        await firstValueFrom(
          this.clinicaService.update(this.editingClinica.id, {
            nome: this.clinicaForm.nome.trim(),
            contato: this.clinicaForm.contato.trim(),
            ativo: this.clinicaForm.ativo
          })
        );
        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: 'Clínica atualizada!'
        });
      } else {
        // Criando
        const novaClinica: ClinicaCreate = {
          nome: this.clinicaForm.nome.trim(),
          contato: this.clinicaForm.contato.trim(),
          ativo: this.clinicaForm.ativo
        };
        await firstValueFrom(this.clinicaService.create(novaClinica));
        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: 'Clínica cadastrada!'
        });
      }

      this.closeDialog();
      this.loadData();
    } catch (error) {
      this.messageService.add({
        severity: 'error',
        summary: 'Erro',
        detail: 'Erro ao salvar clínica'
      });
    }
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

  // === Métodos de Anestesia ===
  getEmptyAnestesiaForm(): AnestesiaForm {
    return {
      data: new Date(),
      valor: null,
      observacao: '',
      pago: false
    };
  }

  openNewAnestesiaDialog(clinica: Clinica, event: Event) {
    event.stopPropagation();
    this.anestesiaClinicaId = clinica.id;
    this.anestesiaClinicaNome = clinica.nome;
    this.anestesiaForm = this.getEmptyAnestesiaForm();
    this.anestesiaEditMode = false;
    this.anestesiaEditingId = null;
    this.anestesiaDialogVisible = true;
  }

  editAnestesia(anestesia: Anestesia, clinica: Clinica) {
    this.anestesiaClinicaId = clinica.id;
    this.anestesiaClinicaNome = clinica.nome;
    this.anestesiaForm = {
      data: new Date(anestesia.data),
      valor: anestesia.valor,
      observacao: anestesia.observacao || '',
      pago: (anestesia.valorPago || 0) >= anestesia.valor
    };
    this.anestesiaEditMode = true;
    this.anestesiaEditingId = anestesia.id;
    this.anestesiaDialogVisible = true;
  }

  closeAnestesiaDialog() {
    this.anestesiaDialogVisible = false;
    this.anestesiaForm = this.getEmptyAnestesiaForm();
    this.anestesiaClinicaId = null;
    this.anestesiaClinicaNome = '';
    this.anestesiaEditingId = null;
  }

  async saveAnestesia() {
    if (!this.anestesiaClinicaId || !this.anestesiaForm.valor) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Atenção',
        detail: 'Preencha todos os campos obrigatórios'
      });
      return;
    }

    const anestesiaData: AnestesiaCreate = {
      data: this.anestesiaForm.data,
      clinicaId: this.anestesiaClinicaId,
      valor: this.anestesiaForm.valor,
      observacao: this.anestesiaForm.observacao || undefined,
      valorPago: this.anestesiaForm.pago ? this.anestesiaForm.valor : 0,
      dataPagamento: this.anestesiaForm.pago ? new Date() : undefined
    };

    try {
      if (this.anestesiaEditMode && this.anestesiaEditingId) {
        await firstValueFrom(
          this.anestesiaService.update(this.anestesiaEditingId, anestesiaData)
        );
        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: 'Anestesia atualizada com sucesso'
        });
      } else {
        await firstValueFrom(this.anestesiaService.create(anestesiaData));
        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: 'Anestesia cadastrada com sucesso'
        });
      }
      this.closeAnestesiaDialog();
      this.loadData();
    } catch (error) {
      this.messageService.add({
        severity: 'error',
        summary: 'Erro',
        detail: 'Erro ao salvar anestesia'
      });
    }
  }

  confirmDeleteAnestesia(anestesia: Anestesia) {
    this.confirmationService.confirm({
      message: `Deseja realmente excluir esta anestesia de ${this.formatCurrency(anestesia.valor)}?`,
      header: 'Confirmar Exclusão',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sim',
      rejectLabel: 'Não',
      accept: async () => {
        try {
          await firstValueFrom(this.anestesiaService.delete(anestesia.id));
          this.loadData();
          this.messageService.add({
            severity: 'success',
            summary: 'Sucesso',
            detail: 'Anestesia excluída com sucesso'
          });
        } catch (error) {
          this.messageService.add({
            severity: 'error',
            summary: 'Erro',
            detail: 'Erro ao excluir anestesia'
          });
        }
      }
    });
  }

  // === Métodos de Histórico ===
  openHistoricoDialog(resumo: ResumoClinica, event: Event) {
    event.stopPropagation();
    this.historicoClinica = resumo;
    this.historicoDialogVisible = true;
  }

  closeHistoricoDialog() {
    this.historicoDialogVisible = false;
    this.historicoClinica = null;
  }

  getStatusAnestesia(anestesia: Anestesia): 'success' | 'warn' | 'danger' {
    const pendente = getValorPendente(anestesia);
    if (pendente === 0) return 'success';
    if (pendente < anestesia.valor) return 'warn';
    return 'danger';
  }

  getStatusLabel(anestesia: Anestesia): string {
    const pendente = getValorPendente(anestesia);
    if (pendente === 0) return 'Pago';
    if (pendente < anestesia.valor) return 'Parcial';
    return 'Pendente';
  }
}
