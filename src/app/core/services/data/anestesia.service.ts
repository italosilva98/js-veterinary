import { Injectable, inject } from '@angular/core';
import { Observable, combineLatest, map } from 'rxjs';
import { Anestesia, AnestesiaComClinica, AnestesiaCreate, AnestesiaUpdate, MeioPagamento } from '../../models';
import { LocalStorageService, STORAGE_KEYS } from '../storage';
import { ClinicaService } from './clinica.service';

@Injectable({
  providedIn: 'root'
})
export class AnestesiaService {
  private storage = inject(LocalStorageService);
  private clinicaService = inject(ClinicaService);
  private readonly STORAGE_KEY = STORAGE_KEYS.ANESTESIAS;

  getAll(): Observable<Anestesia[]> {
    return this.storage.getAll<Anestesia>(this.STORAGE_KEY);
  }

  getAllComClinica(): Observable<AnestesiaComClinica[]> {
    return combineLatest([
      this.getAll(),
      this.clinicaService.getAll()
    ]).pipe(
      map(([anestesias, clinicas]) => {
        return anestesias.map(anestesia => {
          const clinica = clinicas.find(c => c.id === anestesia.clinicaId);
          return {
            ...anestesia,
            clinicaNome: clinica?.nome || 'Clínica não encontrada'
          };
        });
      })
    );
  }

  getById(id: string): Observable<Anestesia | undefined> {
    return this.getAll().pipe(
      map(anestesias => anestesias.find(a => a.id === id))
    );
  }

  getByPeriodo(inicio: Date, fim: Date): Observable<Anestesia[]> {
    return this.getAll().pipe(
      map(anestesias => anestesias.filter(a => {
        const data = new Date(a.data);
        return data >= inicio && data <= fim;
      }))
    );
  }

  getByClinica(clinicaId: string): Observable<Anestesia[]> {
    return this.getAll().pipe(
      map(anestesias => anestesias.filter(a => a.clinicaId === clinicaId))
    );
  }

  create(data: AnestesiaCreate): Observable<Anestesia> {
    const anestesia: Anestesia = {
      ...data,
      id: this.generateId(),
      criadoEm: new Date(),
      atualizadoEm: new Date()
    };
    return this.storage.set(this.STORAGE_KEY, anestesia);
  }

  update(id: string, data: AnestesiaUpdate): Observable<Anestesia | null> {
    return this.storage.update<Anestesia>(this.STORAGE_KEY, id, {
      ...data,
      atualizadoEm: new Date()
    });
  }

  marcarComoPago(id: string, dataPagamento: Date = new Date()): Observable<Anestesia | null> {
    return this.update(id, {
      dataPagamento
    });
  }

  registrarPagamento(id: string, valorPago: number, dataPagamento: Date | null = new Date(), meioPagamento?: MeioPagamento): Observable<Anestesia | null> {
    return this.update(id, {
      valorPago,
      dataPagamento: dataPagamento || undefined,
      meioPagamento
    });
  }

  delete(id: string): Observable<boolean> {
    return this.storage.delete(this.STORAGE_KEY, id);
  }

  private generateId(): string {
    return `ane_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
