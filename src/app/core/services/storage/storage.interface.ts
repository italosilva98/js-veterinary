import { Observable } from 'rxjs';

/**
 * Interface abstrata para operações de storage
 * Permite trocar localStorage por API/banco de dados facilmente
 */
export interface IStorageService {
  get<T>(key: string): Observable<T | null>;
  getAll<T>(key: string): Observable<T[]>;
  set<T>(key: string, value: T): Observable<T>;
  update<T>(key: string, id: string, value: Partial<T>): Observable<T | null>;
  delete(key: string, id: string): Observable<boolean>;
  clear(key: string): Observable<void>;
}

export const STORAGE_KEYS = {
  CLINICAS: 'vetanest_clinicas',
  ANESTESIAS: 'vetanest_anestesias',
  GASTOS: 'vetanest_gastos',
  CONFIG: 'vetanest_config'
} as const;
