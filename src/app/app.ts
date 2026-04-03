import { Component, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SeedService } from './core/services/data/seed.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  styles: []
})
export class App implements OnInit {
  private seedService = inject(SeedService);

  ngOnInit() {
    // Carrega dados de demonstração se não existirem
    // if (!this.seedService.hasSeedData()) {
    //   this.seedService.seedAll();
    // }
  }
}
