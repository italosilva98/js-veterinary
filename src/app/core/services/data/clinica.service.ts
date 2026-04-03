import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Clinica, ClinicaCreate, ClinicaUpdate } from '../../models';
import { LocalStorageService, STORAGE_KEYS } from '../storage';

@Injectable({
  providedIn: 'root'
})
export class ClinicaService {
  private storage = inject(LocalStorageService);
  private readonly STORAGE_KEY = STORAGE_KEYS.CLINICAS;

  getAll(): Observable<Clinica[]> {
    return this.storage.getAll<Clinica>(this.STORAGE_KEY);
  }

  getById(id: string): Observable<Clinica | undefined> {
    return this.getAll().pipe(
      map(clinicas => clinicas.find(c => c.id === id))
    );
  }

  getAtivas(): Observable<Clinica[]> {
    return this.getAll().pipe(
      map(clinicas => clinicas.filter(c => c.ativo))
    );
  }

  create(data: ClinicaCreate): Observable<Clinica> {
    const clinica: Clinica = {
      ...data,
      id: this.generateId(),
      criadoEm: new Date(),
      atualizadoEm: new Date()
    };
    return this.storage.set(this.STORAGE_KEY, clinica);
  }

  update(id: string, data: ClinicaUpdate): Observable<Clinica | null> {
    return this.storage.update<Clinica>(this.STORAGE_KEY, id, {
      ...data,
      atualizadoEm: new Date()
    });
  }

  delete(id: string): Observable<boolean> {
    return this.storage.delete(this.STORAGE_KEY, id);
  }

  private generateId(): string {
    return `cli_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
