import { Injectable } from '@angular/core';
import { Anestesia, Clinica, Gasto } from '../../models';
import { STORAGE_KEYS } from '../storage';

@Injectable({
  providedIn: 'root'
})
export class SeedService {

  seedAll(): void {
    this.seedClinicas();
    this.seedAnestesias();
    this.seedGastos();
  }

  hasSeedData(): boolean {
    const clinicas = localStorage.getItem(STORAGE_KEYS.CLINICAS);
    return clinicas !== null && JSON.parse(clinicas).length > 0;
  }

  private seedClinicas(): void {
    const clinicas: Clinica[] = [
      {
        id: 'cli_001',
        nome: 'Pet Life Veterinária',
        contato: '11999887766',
        endereco: 'Rua das Flores, 123 - Centro',
        ativo: true,
        criadoEm: new Date('2025-01-15'),
        atualizadoEm: new Date('2025-01-15')
      },
      {
        id: 'cli_002',
        nome: 'VetCare Centro Veterinário',
        contato: '11988776655',
        endereco: 'Av. Brasil, 456 - Jardins',
        ativo: true,
        criadoEm: new Date('2025-02-10'),
        atualizadoEm: new Date('2025-02-10')
      },
      {
        id: 'cli_003',
        nome: 'AnimaVet 24h',
        contato: '11977665544',
        endereco: 'Rua dos Animais, 789 - Vila Nova',
        ativo: true,
        criadoEm: new Date('2025-03-05'),
        atualizadoEm: new Date('2025-03-05')
      },
      {
        id: 'cli_004',
        nome: 'Clínica São Francisco',
        contato: '11966554433',
        endereco: 'Praça Central, 50 - Centro',
        ativo: true,
        criadoEm: new Date('2025-04-20'),
        atualizadoEm: new Date('2025-04-20')
      },
      {
        id: 'cli_005',
        nome: 'PetShop & Vet Amigo Fiel',
        contato: '11955443322',
        endereco: 'Rua do Comércio, 200',
        ativo: false,
        criadoEm: new Date('2025-05-01'),
        atualizadoEm: new Date('2025-12-01')
      }
    ];

    localStorage.setItem(STORAGE_KEYS.CLINICAS, this.serialize(clinicas));
  }

  private seedAnestesias(): void {
    const anestesias: Anestesia[] = [
      // Janeiro 2026 - Mix de pagas e pendentes
      { id: 'ane_001', data: new Date('2026-01-02'), clinicaId: 'cli_001', valor: 350, dataPagamento: new Date('2026-01-05'), observacao: 'Castração canino grande porte', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_002', data: new Date('2026-01-03'), clinicaId: 'cli_002', valor: 280, observacao: 'Castração felino - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_003', data: new Date('2026-01-04'), clinicaId: 'cli_003', valor: 450, observacao: 'Cirurgia ortopédica - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_004', data: new Date('2026-01-05'), clinicaId: 'cli_001', valor: 320, observacao: 'Ovariohisterectomia - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_005', data: new Date('2026-01-06'), clinicaId: 'cli_004', valor: 250, dataPagamento: new Date('2026-01-06'), observacao: 'Limpeza dentária', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_006', data: new Date('2026-01-07'), clinicaId: 'cli_002', valor: 380, observacao: 'Mastectomia - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_007', data: new Date('2026-01-08'), clinicaId: 'cli_003', valor: 300, observacao: 'Castração canino - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_008', data: new Date('2026-01-08'), clinicaId: 'cli_001', valor: 420, observacao: 'Cirurgia abdominal - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_009', data: new Date('2026-01-09'), clinicaId: 'cli_004', valor: 350, observacao: 'Herniorrafia - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_010', data: new Date('2026-01-09'), clinicaId: 'cli_002', valor: 280, observacao: 'Castração felino - PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },

      // Dezembro 2025 - Algumas pendentes
      { id: 'ane_011', data: new Date('2025-12-02'), clinicaId: 'cli_001', valor: 350, dataPagamento: new Date('2025-12-10'), criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_012', data: new Date('2025-12-05'), clinicaId: 'cli_002', valor: 300, observacao: 'Dezembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_013', data: new Date('2025-12-08'), clinicaId: 'cli_003', valor: 500, observacao: 'Dezembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_014', data: new Date('2025-12-10'), clinicaId: 'cli_001', valor: 280, observacao: 'Dezembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_015', data: new Date('2025-12-12'), clinicaId: 'cli_004', valor: 400, dataPagamento: new Date('2025-12-28'), criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_016', data: new Date('2025-12-15'), clinicaId: 'cli_002', valor: 350, observacao: 'Dezembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_017', data: new Date('2025-12-18'), clinicaId: 'cli_003', valor: 320, dataPagamento: new Date('2025-12-28'), criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_018', data: new Date('2025-12-20'), clinicaId: 'cli_001', valor: 380, observacao: 'Dezembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_019', data: new Date('2025-12-22'), clinicaId: 'cli_004', valor: 290, observacao: 'Dezembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_020', data: new Date('2025-12-28'), clinicaId: 'cli_002', valor: 450, dataPagamento: new Date('2026-01-08'), criadoEm: new Date(), atualizadoEm: new Date() },

      // Novembro 2025 - Maioria pendente
      { id: 'ane_021', data: new Date('2025-11-05'), clinicaId: 'cli_001', valor: 320, observacao: 'Novembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_022', data: new Date('2025-11-08'), clinicaId: 'cli_003', valor: 280, observacao: 'Novembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_023', data: new Date('2025-11-12'), clinicaId: 'cli_002', valor: 400, observacao: 'Novembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_024', data: new Date('2025-11-18'), clinicaId: 'cli_004', valor: 350, dataPagamento: new Date('2025-11-30'), criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_025', data: new Date('2025-11-22'), clinicaId: 'cli_001', valor: 300, observacao: 'Novembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_026', data: new Date('2025-11-25'), clinicaId: 'cli_003', valor: 450, observacao: 'Novembro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },

      // Outubro 2025 - Clínica cli_002 muito atrasada
      { id: 'ane_027', data: new Date('2025-10-03'), clinicaId: 'cli_002', valor: 380, observacao: 'Outubro PENDENTE - ATRASADO', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_028', data: new Date('2025-10-10'), clinicaId: 'cli_002', valor: 290, observacao: 'Outubro PENDENTE - ATRASADO', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_029', data: new Date('2025-10-15'), clinicaId: 'cli_001', valor: 350, dataPagamento: new Date('2025-10-25'), criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_030', data: new Date('2025-10-20'), clinicaId: 'cli_003', valor: 420, observacao: 'Outubro PENDENTE', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_031', data: new Date('2025-10-25'), clinicaId: 'cli_002', valor: 330, observacao: 'Outubro PENDENTE - ATRASADO', criadoEm: new Date(), atualizadoEm: new Date() },

      // Setembro 2025 - cli_002 ainda mais atrasada
      { id: 'ane_032', data: new Date('2025-09-05'), clinicaId: 'cli_002', valor: 400, observacao: 'Setembro PENDENTE - MUITO ATRASADO', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_033', data: new Date('2025-09-15'), clinicaId: 'cli_002', valor: 350, observacao: 'Setembro PENDENTE - MUITO ATRASADO', criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_034', data: new Date('2025-09-20'), clinicaId: 'cli_001', valor: 280, dataPagamento: new Date('2025-09-30'), criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'ane_035', data: new Date('2025-09-25'), clinicaId: 'cli_004', valor: 320, dataPagamento: new Date('2025-10-05'), criadoEm: new Date(), atualizadoEm: new Date() },
    ];

    localStorage.setItem(STORAGE_KEYS.ANESTESIAS, this.serialize(anestesias));
  }

  private seedGastos(): void {
    const gastos: Gasto[] = [
      // Janeiro 2026
      { id: 'gas_001', data: new Date('2026-01-02'), categoria: 'empresa', descricao: 'Combustível semana 1', valor: 250, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_002', data: new Date('2026-01-03'), categoria: 'empresa', descricao: 'Seringas e agulhas', valor: 180, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_003', data: new Date('2026-01-05'), categoria: 'empresa', descricao: 'Anestésicos (Propofol, Isoflurano)', valor: 450, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_004', data: new Date('2026-01-07'), categoria: 'empresa', descricao: 'Manutenção monitor multiparamétrico', valor: 320, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_005', data: new Date('2026-01-08'), categoria: 'empresa', descricao: 'Combustível semana 2', valor: 280, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_006', data: new Date('2026-01-09'), categoria: 'pessoal', descricao: 'Jaleco novo', valor: 150, criadoEm: new Date(), atualizadoEm: new Date() },

      // Dezembro 2025
      { id: 'gas_007', data: new Date('2025-12-01'), categoria: 'empresa', descricao: 'Combustível semana 1', valor: 300, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_008', data: new Date('2025-12-05'), categoria: 'empresa', descricao: 'Tubos endotraqueais', valor: 220, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_009', data: new Date('2025-12-08'), categoria: 'empresa', descricao: 'Combustível semana 2', valor: 280, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_010', data: new Date('2025-12-10'), categoria: 'empresa', descricao: 'Anestésicos diversos', valor: 380, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_011', data: new Date('2025-12-15'), categoria: 'empresa', descricao: 'Combustível semana 3', valor: 260, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_012', data: new Date('2025-12-18'), categoria: 'empresa', descricao: 'Calibração equipamentos', valor: 200, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_013', data: new Date('2025-12-22'), categoria: 'empresa', descricao: 'Combustível semana 4', valor: 290, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_014', data: new Date('2025-12-28'), categoria: 'pessoal', descricao: 'Material de escritório', valor: 80, criadoEm: new Date(), atualizadoEm: new Date() },

      // Novembro 2025
      { id: 'gas_015', data: new Date('2025-11-03'), categoria: 'empresa', descricao: 'Combustível', valor: 320, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_016', data: new Date('2025-11-10'), categoria: 'empresa', descricao: 'Medicamentos', valor: 400, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_017', data: new Date('2025-11-15'), categoria: 'empresa', descricao: 'Combustível', valor: 280, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_018', data: new Date('2025-11-20'), categoria: 'empresa', descricao: 'Revisão vaporizador', valor: 450, criadoEm: new Date(), atualizadoEm: new Date() },
      { id: 'gas_019', data: new Date('2025-11-25'), categoria: 'empresa', descricao: 'Combustível', valor: 300, criadoEm: new Date(), atualizadoEm: new Date() },
    ];

    localStorage.setItem(STORAGE_KEYS.GASTOS, this.serialize(gastos));
  }

  private serialize<T>(value: T): string {
    return JSON.stringify(value, (_, v) => {
      if (v instanceof Date) {
        return { __type: 'Date', value: v.toISOString() };
      }
      return v;
    });
  }
}
