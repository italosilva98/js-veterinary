import { InjectionToken } from '@angular/core';
import { IStorageService } from './storage.interface';

export const STORAGE_SERVICE = new InjectionToken<IStorageService>('StorageService');

export * from './local-storage.service';
export * from './storage.interface';

