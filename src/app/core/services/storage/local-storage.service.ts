import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { IStorageService } from './storage.interface';

interface WithId {
  id: string;
}

/**
 * Implementação do storage usando localStorage
 * Pode ser substituída por uma implementação de API posteriormente
 */
@Injectable({
  providedIn: 'root'
})
export class LocalStorageService implements IStorageService {

  get<T>(key: string): Observable<T | null> {
    try {
      const item = localStorage.getItem(key);
      if (!item) return of(null);
      return of(this.deserialize<T>(item));
    } catch {
      return of(null);
    }
  }

  getAll<T>(key: string): Observable<T[]> {
    try {
      const item = localStorage.getItem(key);
      if (!item) return of([]);
      const data = this.deserialize<T[]>(item);
      return of(Array.isArray(data) ? data : []);
    } catch {
      return of([]);
    }
  }

  set<T>(key: string, value: T): Observable<T> {
    try {
      // Se for um array, adiciona ao existente
      if (this.isWithId(value)) {
        const existing = this.getFromStorage<WithId[]>(key) || [];
        const index = existing.findIndex(item => item.id === (value as WithId).id);

        if (index >= 0) {
          existing[index] = value as WithId;
        } else {
          existing.push(value as WithId);
        }

        localStorage.setItem(key, this.serialize(existing));
      } else {
        localStorage.setItem(key, this.serialize(value));
      }
      return of(value);
    } catch (error) {
      throw new Error(`Erro ao salvar dados: ${error}`);
    }
  }

  update<T>(key: string, id: string, value: Partial<T>): Observable<T | null> {
    try {
      const existing = this.getFromStorage<(T & WithId)[]>(key) || [];
      const index = existing.findIndex(item => item.id === id);

      if (index < 0) return of(null);

      existing[index] = { ...existing[index], ...value } as T & WithId;
      localStorage.setItem(key, this.serialize(existing));

      return of(existing[index] as T);
    } catch {
      return of(null);
    }
  }

  delete(key: string, id: string): Observable<boolean> {
    try {
      const existing = this.getFromStorage<WithId[]>(key) || [];
      const filtered = existing.filter(item => item.id !== id);

      if (filtered.length === existing.length) return of(false);

      localStorage.setItem(key, this.serialize(filtered));
      return of(true);
    } catch {
      return of(false);
    }
  }

  clear(key: string): Observable<void> {
    localStorage.removeItem(key);
    return of(void 0);
  }

  private serialize<T>(value: T): string {
    return JSON.stringify(value, (_, v) => {
      if (v instanceof Date) {
        return { __type: 'Date', value: v.toISOString() };
      }
      return v;
    });
  }

  private deserialize<T>(json: string): T {
    return JSON.parse(json, (_, v) => {
      if (v && typeof v === 'object' && v.__type === 'Date') {
        return new Date(v.value);
      }
      return v;
    });
  }

  private getFromStorage<T>(key: string): T | null {
    const item = localStorage.getItem(key);
    if (!item) return null;
    return this.deserialize<T>(item);
  }

  private isWithId(value: unknown): value is WithId {
    return typeof value === 'object' && value !== null && 'id' in value;
  }
}
