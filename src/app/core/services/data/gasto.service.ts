import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CategoriaGasto, Gasto, GastoCreate, GastoUpdate } from '../../models';
import { LocalStorageService, STORAGE_KEYS } from '../storage';

@Injectable({
  providedIn: 'root'
})
export class GastoService {
  private storage = inject(LocalStorageService);
  private readonly STORAGE_KEY = STORAGE_KEYS.GASTOS;

  getAll(): Observable<Gasto[]> {
    return this.storage.getAll<Gasto>(this.STORAGE_KEY);
  }

  getById(id: string): Observable<Gasto | undefined> {
    return this.getAll().pipe(
      map(gastos => gastos.find(g => g.id === id))
    );
  }

  getByPeriodo(inicio: Date, fim: Date): Observable<Gasto[]> {
    return this.getAll().pipe(
      map(gastos => gastos.filter(g => {
        const data = new Date(g.data);
        return data >= inicio && data <= fim;
      }))
    );
  }

  getByCategoria(categoria: CategoriaGasto): Observable<Gasto[]> {
    return this.getAll().pipe(
      map(gastos => gastos.filter(g => g.categoria === categoria))
    );
  }

  create(data: GastoCreate): Observable<Gasto> {
    const gasto: Gasto = {
      ...data,
      id: this.generateId(),
      criadoEm: new Date(),
      atualizadoEm: new Date()
    };
    return this.storage.set(this.STORAGE_KEY, gasto);
  }

  update(id: string, data: GastoUpdate): Observable<Gasto | null> {
    return this.storage.update<Gasto>(this.STORAGE_KEY, id, {
      ...data,
      atualizadoEm: new Date()
    });
  }

  delete(id: string): Observable<boolean> {
    return this.storage.delete(this.STORAGE_KEY, id);
  }

  private generateId(): string {
    return `gas_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
