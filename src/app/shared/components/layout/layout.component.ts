import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="layout-wrapper">
      <!-- Mobile Header -->
      <header class="mobile-header">
        <button class="menu-toggle" (click)="toggleSidebar()">
          <i class="pi pi-bars"></i>
        </button>
        <span class="logo">
          <i class="pi pi-heart-fill"></i>
          VetAnest
        </span>
      </header>

      <!-- Overlay -->
      <div class="sidebar-overlay" [class.active]="sidebarOpen" (click)="closeSidebar()"></div>

      <!-- Sidebar -->
      <aside class="layout-sidebar" [class.open]="sidebarOpen">
        <div class="sidebar-header">
          <i class="pi pi-heart-fill"></i>
          <span>VetAnest</span>
        </div>

        <nav class="sidebar-nav">
          <a routerLink="/dashboard" routerLinkActive="active" class="nav-item" (click)="closeSidebar()">
            <i class="pi pi-chart-bar"></i>
            <span>Dashboard</span>
          </a>
          <a routerLink="/clinicas" routerLinkActive="active" class="nav-item" (click)="closeSidebar()">
            <i class="pi pi-building"></i>
            <span>Clínicas</span>
          </a>
          <a routerLink="/faturamento" routerLinkActive="active" class="nav-item" (click)="closeSidebar()">
            <i class="pi pi-dollar"></i>
            <span>Faturamento</span>
          </a>
          <a routerLink="/gastos" routerLinkActive="active" class="nav-item" (click)="closeSidebar()">
            <i class="pi pi-wallet"></i>
            <span>Gastos</span>
          </a>
        </nav>
      </aside>

      <!-- Main Content -->
      <main class="layout-main">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    .layout-wrapper {
      display: flex;
      min-height: 100vh;
      background-color: var(--surface-ground);
    }

    /* Mobile Header */
    .mobile-header {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 56px;
      background: var(--surface-card);
      border-bottom: 1px solid var(--surface-border);
      align-items: center;
      padding: 0 1rem;
      gap: 1rem;
      z-index: 1000;
    }

    .menu-toggle {
      background: none;
      border: none;
      font-size: 1.25rem;
      cursor: pointer;
      padding: 0.5rem;
      color: var(--text-color);
    }

    .mobile-header .logo {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 700;
      font-size: 1.1rem;
      color: var(--primary-color);
    }

    /* Overlay */
    .sidebar-overlay {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      z-index: 1001;
    }

    .sidebar-overlay.active {
      display: block;
    }

    /* Sidebar */
    .layout-sidebar {
      width: 250px;
      background: var(--surface-card);
      border-right: 1px solid var(--surface-border);
      display: flex;
      flex-direction: column;
      position: fixed;
      height: 100vh;
      z-index: 1002;
      transition: transform 0.3s ease;
    }

    .sidebar-header {
      padding: 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--primary-color);
      border-bottom: 1px solid var(--surface-border);

      i {
        font-size: 1.75rem;
      }
    }

    .sidebar-nav {
      padding: 1rem 0;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.875rem 1.5rem;
      color: var(--text-color-secondary);
      text-decoration: none;
      transition: all 0.2s ease;
      border-left: 3px solid transparent;

      i {
        font-size: 1.1rem;
      }

      &:hover {
        background-color: var(--surface-hover);
        color: var(--text-color);
      }

      &.active {
        background: rgba(59, 130, 246, 0.1);
        color: var(--primary-color);
        border-left-color: var(--primary-color);
        font-weight: 600;
      }
    }

    .layout-main {
      flex: 1;
      margin-left: 250px;
      padding: 1.5rem;
      min-height: 100vh;
    }

    /* Mobile Styles */
    @media (max-width: 768px) {
      .mobile-header {
        display: flex;
      }

      .layout-sidebar {
        transform: translateX(-100%);
      }

      .layout-sidebar.open {
        transform: translateX(0);
      }

      .layout-main {
        margin-left: 0;
        padding: 1rem;
        padding-top: calc(56px + 1rem);
      }
    }
  `]
})
export class LayoutComponent {
  sidebarOpen = false;

  toggleSidebar() {
    this.sidebarOpen = !this.sidebarOpen;
  }

  closeSidebar() {
    this.sidebarOpen = false;
  }
}
