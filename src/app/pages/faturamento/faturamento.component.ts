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
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';

import { CheckboxModule } from 'primeng/checkbox';

import { Anestesia, Clinica, getValorPendente, isAnestesiaPaga, MeioPagamento, MEIOS_PAGAMENTO } from '../../core/models';
import { AnestesiaService } from '../../core/services/data/anestesia.service';
import { ClinicaService } from '../../core/services/data/clinica.service';

type ModoPagamento = 'fifo' | 'especifico';

interface HistoricoMes {
  mesAno: string;
  mesNome: string;
  mes: number;
  ano: number;
  receita: number;
  pendente: number;
  anestesiasPendentes: Anestesia[];
}

interface PaymentPreview {
  mesAno: string;
  mesNome: string;
  valorAbatido: number;
}

interface AnestesiaOption {
  label: string;
  value: string;
  anestesia: Anestesia;
}

interface PaymentForm {
  clinicaId: string;
  modoPagamento: ModoPagamento;
  anestesiaId: string; // para modo específico
  valor: number | null;
  dataPagamento: Date;
  meioPagamento: MeioPagamento;
}

interface EditPaymentForm {
  anestesiaId: string;
  valorPago: number | null;
  dataPagamento: Date | null;
  meioPagamento: MeioPagamento;
}

interface AnestesiaPaga {
  anestesia: Anestesia;
  clinica: Clinica | undefined;
}

@Component({
  selector: 'app-faturamento',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TagModule,
    ButtonModule,
    DialogModule,
    SelectModule,
    DatePickerModule,
    InputNumberModule,
    ToastModule,
    TooltipModule,
    CheckboxModule,
    ConfirmDialogModule
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './faturamento.component.html',
  styleUrls: ['./faturamento.component.scss']
})
export class FaturamentoComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  clinicas = signal<Clinica[]>([]);
  anestesias = signal<Anestesia[]>([]);

  paymentDialogVisible = false;
  paymentForm: PaymentForm = this.getEmptyPaymentForm();

  editPaymentDialogVisible = false;
  editPaymentForm: EditPaymentForm = this.getEmptyEditPaymentForm();
  editingAnestesia: Anestesia | null = null;

  meioPagamentoOptions = MEIOS_PAGAMENTO;

  modoPagamentoOptions = [
    { label: 'Abater das mais antigas (FIFO)', value: 'fifo' as ModoPagamento },
    { label: 'Selecionar anestesia específica', value: 'especifico' as ModoPagamento }
  ];

  private historicoCache: Map<string, HistoricoMes[]> = new Map();

  // Computed para filtrar clínicas que têm pendências OU têm excedente
  filteredClinicas = computed(() => {
    return this.clinicas().filter(clinica => {
      return this.getTotalPendente(clinica.id) > 0 ||
             this.getTotalExcedente(clinica.id) > 0;
    });
  });

  // Computed para clínicas com pendências (para o select do pagamento)
  clinicasComPendencia = computed(() => {
    return this.clinicas().filter(c => this.getTotalPendente(c.id) > 0);
  });

  // Computed para anestesias pendentes da clínica selecionada
  anestesiasPendentesClinica = computed((): AnestesiaOption[] => {
    if (!this.paymentForm.clinicaId) return [];

    return this.anestesias()
      .filter(a => a.clinicaId === this.paymentForm.clinicaId && !isAnestesiaPaga(a))
      .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime())
      .map(a => ({
        label: `${this.formatDate(a.data)} - ${this.formatCurrency(getValorPendente(a))}${a.observacao ? ' - ' + a.observacao : ''}`,
        value: a.id,
        anestesia: a
      }));
  });

  // Computed para anestesias pagas recentemente (últimos 30 dias)
  pagamentosRecentes = computed((): AnestesiaPaga[] => {
    const hoje = new Date();
    const limite = new Date(hoje.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 dias atrás

    return this.anestesias()
      .filter(a => {
        if (!a.dataPagamento || !a.valorPago || a.valorPago <= 0) return false;
        const dataPagamento = new Date(a.dataPagamento);
        return dataPagamento >= limite;
      })
      .sort((a, b) => new Date(b.dataPagamento!).getTime() - new Date(a.dataPagamento!).getTime())
      .map(anestesia => ({
        anestesia,
        clinica: this.clinicas().find(c => c.id === anestesia.clinicaId)
      }));
  });

  clinicaPaymentOptions = computed(() => {
    return this.clinicas()
      .filter(c => this.getTotalPendente(c.id) > 0)
      .map(c => ({
        label: `${c.nome} - ${this.formatCurrency(this.getTotalPendente(c.id))} pendente`,
        value: c.id
      }));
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
        this.calculateHistorico();
      });
  }

  calculateHistorico() {
    this.historicoCache.clear();

    const mesesNomes = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    this.clinicas().forEach(clinica => {
      // Apenas anestesias com valor pendente desta clínica
      const anestesiasPendentes = this.anestesias().filter(
        a => a.clinicaId === clinica.id && !isAnestesiaPaga(a)
      );

      // Agrupar por mês/ano
      const historicoMap = new Map<string, HistoricoMes>();

      anestesiasPendentes.forEach(anestesia => {
        const data = new Date(anestesia.data);
        const mes = data.getMonth();
        const ano = data.getFullYear();
        const mesAno = `${ano}-${String(mes + 1).padStart(2, '0')}`;

        if (!historicoMap.has(mesAno)) {
          historicoMap.set(mesAno, {
            mesAno,
            mesNome: `${mesesNomes[mes]}/${ano}`,
            mes,
            ano,
            receita: 0,
            pendente: 0,
            anestesiasPendentes: []
          });
        }

        const hist = historicoMap.get(mesAno)!;
        hist.receita += anestesia.valor;
        hist.pendente += getValorPendente(anestesia); // Usa valor pendente real
        hist.anestesiasPendentes.push(anestesia);
      });

      // Ordenar por mês (mais antigo primeiro)
      const historico = Array.from(historicoMap.values())
        .sort((a, b) => a.mesAno.localeCompare(b.mesAno));

      this.historicoCache.set(clinica.id, historico);
    });
  }

  getHistoricoClinica(clinicaId: string): HistoricoMes[] {
    return this.historicoCache.get(clinicaId) || [];
  }

  getTotalPendente(clinicaId: string): number {
    // Calcula o total pendente considerando excedentes de outras anestesias
    const anestesiasClinica = this.anestesias().filter(a => a.clinicaId === clinicaId);

    // Soma total dos valores das anestesias
    const totalValor = anestesiasClinica.reduce((sum, a) => sum + a.valor, 0);

    // Soma total já pago (incluindo excedentes)
    const totalPago = anestesiasClinica.reduce((sum, a) => sum + (a.valorPago || 0), 0);

    // Pendente é o total menos o que já foi pago (pode ser negativo se houver muito excedente)
    return Math.max(0, totalValor - totalPago);
  }

  // Calcula o total de excedente da clínica (valores pagos além do devido)
  getTotalExcedente(clinicaId: string): number {
    const anestesiasClinica = this.anestesias().filter(a => a.clinicaId === clinicaId);

    return anestesiasClinica.reduce((sum, a) => {
      const excedente = (a.valorPago || 0) - a.valor;
      return sum + (excedente > 0 ? excedente : 0);
    }, 0);
  }

  getClinicaPendente(clinicaId: string): number {
    return this.getTotalPendente(clinicaId);
  }

  getMesesPendentes(clinicaId: string): number {
    const anestesiasClinica = this.anestesias().filter(
      a => a.clinicaId === clinicaId && !isAnestesiaPaga(a)
    );

    const mesesSet = new Set<string>();
    anestesiasClinica.forEach(a => {
      const data = new Date(a.data);
      mesesSet.add(`${data.getFullYear()}-${data.getMonth()}`);
    });

    return mesesSet.size;
  }

  getEmptyPaymentForm(): PaymentForm {
    return {
      clinicaId: '',
      modoPagamento: 'fifo',
      anestesiaId: '',
      valor: null,
      dataPagamento: new Date(),
      meioPagamento: 'pix'
    };
  }

  getAnestesiaSelecionada(): Anestesia | undefined {
    if (!this.paymentForm.anestesiaId) return undefined;
    return this.anestesias().find(a => a.id === this.paymentForm.anestesiaId);
  }

  getEmptyEditPaymentForm(): EditPaymentForm {
    return {
      anestesiaId: '',
      valorPago: null,
      dataPagamento: null,
      meioPagamento: 'pix'
    };
  }

  openPaymentDialog() {
    this.paymentForm = this.getEmptyPaymentForm();
    this.paymentDialogVisible = true;
  }

  closePaymentDialog() {
    this.paymentDialogVisible = false;
    this.paymentForm = this.getEmptyPaymentForm();
  }

  onClinicaPaymentChange() {
    // Resetar seleções ao trocar clínica
    this.paymentForm.anestesiaId = '';
    this.paymentForm.valor = null;

    // Se modo FIFO, sugere valor total pendente
    if (this.paymentForm.clinicaId && this.paymentForm.modoPagamento === 'fifo') {
      this.paymentForm.valor = this.getTotalPendente(this.paymentForm.clinicaId);
    }
  }

  onModoPagamentoChange() {
    this.paymentForm.anestesiaId = '';
    this.paymentForm.valor = null;

    if (this.paymentForm.modoPagamento === 'fifo' && this.paymentForm.clinicaId) {
      this.paymentForm.valor = this.getTotalPendente(this.paymentForm.clinicaId);
    }
  }

  onAnestesiaChange() {
    // Quando seleciona uma anestesia específica, sugere o valor pendente dela
    const anestesia = this.getAnestesiaSelecionada();
    if (anestesia) {
      this.paymentForm.valor = getValorPendente(anestesia);
    }
  }

  getExcedentePreview(): number {
    if (this.paymentForm.modoPagamento !== 'especifico') return 0;

    const anestesia = this.getAnestesiaSelecionada();
    if (!anestesia || !this.paymentForm.valor) return 0;

    const pendente = getValorPendente(anestesia);
    return Math.max(0, this.paymentForm.valor - pendente);
  }

  getPaymentPreview(): PaymentPreview[] {
    if (!this.paymentForm.clinicaId || !this.paymentForm.valor || this.paymentForm.valor <= 0) {
      return [];
    }

    const mesesNomes = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    // Buscar todas as anestesias pendentes desta clínica, ordenadas por data (mais antiga primeiro)
    const anestesiasPendentes = this.anestesias()
      .filter(a => a.clinicaId === this.paymentForm.clinicaId && !isAnestesiaPaga(a))
      .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());

    // Agrupar por mês
    const mesesMap = new Map<string, { mesNome: string; valor: number }>();

    anestesiasPendentes.forEach(a => {
      const data = new Date(a.data);
      const mesAno = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
      const mesNome = `${mesesNomes[data.getMonth()]}/${data.getFullYear()}`;

      if (!mesesMap.has(mesAno)) {
        mesesMap.set(mesAno, { mesNome, valor: 0 });
      }
      mesesMap.get(mesAno)!.valor += getValorPendente(a); // Usa valor pendente real
    });

    // Simular abatimento
    let valorRestante = this.paymentForm.valor || 0;
    const previews: PaymentPreview[] = [];

    const mesesOrdenados = Array.from(mesesMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]));

    for (const [mesAno, { mesNome, valor }] of mesesOrdenados) {
      if (valorRestante <= 0) break;

      const valorAbatido = Math.min(valorRestante, valor);
      previews.push({ mesAno, mesNome, valorAbatido });
      valorRestante -= valorAbatido;
    }

    return previews;
  }

  canConfirmPayment(): boolean {
    const baseValid = !!(
      this.paymentForm.clinicaId &&
      this.paymentForm.valor &&
      this.paymentForm.valor > 0 &&
      this.paymentForm.dataPagamento
    );

    if (this.paymentForm.modoPagamento === 'especifico') {
      return baseValid && !!this.paymentForm.anestesiaId;
    }

    return baseValid;
  }

  confirmPayment() {
    if (!this.canConfirmPayment()) return;

    const excedente = this.getExcedentePreview();
    let mensagem = `Confirmar pagamento de ${this.formatCurrency(this.paymentForm.valor || 0)}?`;

    if (excedente > 0) {
      mensagem += ` O excedente de ${this.formatCurrency(excedente)} será computado para abater pendências futuras.`;
    }

    this.confirmationService.confirm({
      message: mensagem,
      header: 'Confirmar Pagamento',
      icon: 'pi pi-dollar',
      acceptLabel: 'Confirmar',
      rejectLabel: 'Cancelar',
      accept: () => {
        this.processPayment();
      }
    });
  }

  processPayment() {
    if (this.paymentForm.modoPagamento === 'especifico') {
      this.processPaymentEspecifico();
    } else {
      this.processPaymentFIFO();
    }
  }

  private processPaymentEspecifico() {
    const anestesia = this.getAnestesiaSelecionada();
    if (!anestesia) return;

    const valorPago = this.paymentForm.valor || 0;
    const pendente = getValorPendente(anestesia);
    const excedente = Math.max(0, valorPago - pendente);

    // Salva o valor TOTAL pago (incluindo excedente) para histórico
    const novoValorPago = (anestesia.valorPago || 0) + valorPago;

    // Registrar pagamento da anestesia
    this.anestesiaService.registrarPagamento(
      anestesia.id,
      novoValorPago,
      this.paymentForm.dataPagamento,
      this.paymentForm.meioPagamento
    ).subscribe({
      next: () => {
        const mensagem = excedente > 0
          ? `Pagamento registrado! ${this.formatCurrency(excedente)} de excedente foi computado.`
          : 'Pagamento registrado com sucesso!';

        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: mensagem
        });
        this.closePaymentDialog();
        this.loadData();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: 'Erro ao processar pagamento'
        });
      }
    });
  }

  private processPaymentFIFO() {
    // Buscar anestesias pendentes ordenadas por data (mais antiga primeiro)
    const anestesiasPendentes = this.anestesias()
      .filter(a => a.clinicaId === this.paymentForm.clinicaId && !isAnestesiaPaga(a))
      .sort((a, b) => new Date(a.data).getTime() - new Date(b.data).getTime());

    let valorRestante = this.paymentForm.valor || 0;
    const pagamentos: { anestesia: Anestesia; valorPagar: number }[] = [];

    for (const anestesia of anestesiasPendentes) {
      if (valorRestante <= 0) break;

      const pendente = getValorPendente(anestesia);
      const valorPagar = Math.min(valorRestante, pendente);

      pagamentos.push({ anestesia, valorPagar });
      valorRestante -= valorPagar;
    }

    // Se sobrou valor após pagar todas as anestesias, é computado como excedente
    this.processPaymentSequential(pagamentos, 0, valorRestante);
  }

  private async processPaymentSequential(
    pagamentos: { anestesia: Anestesia; valorPagar: number }[],
    index: number,
    excedenteRestante: number = 0
  ) {
    if (index >= pagamentos.length) {
      // Todos processados
      const mensagem = excedenteRestante > 0
        ? `Pagamento registrado! ${pagamentos.length} anestesia(s) + ${this.formatCurrency(excedenteRestante)} de excedente.`
        : `Pagamento registrado! ${pagamentos.length} anestesia(s) atualizada(s).`;

      this.messageService.add({
        severity: 'success',
        summary: 'Sucesso',
        detail: mensagem
      });
      this.closePaymentDialog();
      this.loadData();
      return;
    }

    const { anestesia, valorPagar } = pagamentos[index];
    const novoValorPago = (anestesia.valorPago || 0) + valorPagar;

    try {
      await firstValueFrom(
        this.anestesiaService.registrarPagamento(
          anestesia.id,
          novoValorPago,
          this.paymentForm.dataPagamento,
          this.paymentForm.meioPagamento
        )
      );
      // Processar próxima
      this.processPaymentSequential(pagamentos, index + 1, excedenteRestante);
    } catch (error) {
      this.messageService.add({
        severity: 'error',
        summary: 'Erro',
        detail: 'Erro ao processar pagamento'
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
    return new Date(date).toLocaleDateString('pt-BR');
  }

  getValorPendente(anestesia: Anestesia): number {
    return getValorPendente(anestesia);
  }

  getMeioPagamentoLabel(meio?: MeioPagamento): string {
    if (!meio) return '-';
    const option = this.meioPagamentoOptions.find(o => o.value === meio);
    return option?.label || meio;
  }

  // === Edição de Pagamentos ===

  openEditPaymentDialog(anestesia: Anestesia) {
    this.editingAnestesia = anestesia;
    this.editPaymentForm = {
      anestesiaId: anestesia.id,
      valorPago: anestesia.valorPago || null,
      dataPagamento: anestesia.dataPagamento ? new Date(anestesia.dataPagamento) : null,
      meioPagamento: anestesia.meioPagamento || 'pix'
    };
    this.editPaymentDialogVisible = true;
  }

  closeEditPaymentDialog() {
    this.editPaymentDialogVisible = false;
    this.editingAnestesia = null;
    this.editPaymentForm = this.getEmptyEditPaymentForm();
  }

  canSaveEditPayment(): boolean {
    return !!(
      this.editPaymentForm.valorPago !== null &&
      this.editPaymentForm.valorPago >= 0 &&
      this.editPaymentForm.dataPagamento
    );
  }

  saveEditPayment() {
    if (!this.canSaveEditPayment() || !this.editingAnestesia) return;

    this.confirmationService.confirm({
      message: `Alterar pagamento para ${this.formatCurrency(this.editPaymentForm.valorPago || 0)}?`,
      header: 'Confirmar Alteração',
      icon: 'pi pi-pencil',
      acceptLabel: 'Confirmar',
      rejectLabel: 'Cancelar',
      accept: () => {
        this.doSaveEditPayment();
      }
    });
  }

  private doSaveEditPayment() {
    if (!this.editingAnestesia) return;

    this.anestesiaService.registrarPagamento(
      this.editingAnestesia.id,
      this.editPaymentForm.valorPago || 0,
      this.editPaymentForm.dataPagamento!,
      this.editPaymentForm.meioPagamento
    ).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: 'Pagamento alterado com sucesso!'
        });
        this.closeEditPaymentDialog();
        this.loadData();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: 'Erro ao alterar pagamento'
        });
      }
    });
  }

  estornarPagamento(anestesia: Anestesia) {
    const clinica = this.clinicas().find(c => c.id === anestesia.clinicaId);
    const clinicaNome = clinica?.nome || 'Clínica';

    this.confirmationService.confirm({
      message: `Deseja estornar o pagamento de ${this.formatCurrency(anestesia.valorPago || 0)} da anestesia em ${clinicaNome} (${this.formatDate(anestesia.data)})?`,
      header: 'Confirmar Estorno',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Estornar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.doEstornarPagamento(anestesia);
      }
    });
  }

  private doEstornarPagamento(anestesia: Anestesia) {
    // Estornar = zerar valorPago e dataPagamento
    this.anestesiaService.registrarPagamento(
      anestesia.id,
      0,
      null as any // Remove data de pagamento
    ).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Sucesso',
          detail: 'Pagamento estornado! A anestesia voltou a ficar pendente.'
        });
        this.loadData();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: 'Erro ao estornar pagamento'
        });
      }
    });
  }
}
