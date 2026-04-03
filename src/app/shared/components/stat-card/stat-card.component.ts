import { Component, input, output } from '@angular/core';
import { CardModule } from 'primeng/card';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [CardModule],
  template: `
    <div class="stat-card" [class]="'stat-card--' + color()">
      <div class="stat-icon">
        <i [class]="'pi ' + icon()"></i>
      </div>
      <div class="stat-content">
        <span class="stat-label">{{ label() }}</span>
        <span class="stat-value">{{ formattedValue() }}</span>
      </div>
    </div>
  `,
  styles: [`
    .stat-card {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1.25rem;
      background: var(--surface-card);
      border-radius: 12px;
      border: 1px solid var(--surface-border);
      transition: transform 0.2s, box-shadow 0.2s;

      &:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
      }
    }

    .stat-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;

      i {
        font-size: 1.5rem;
        color: white;
      }
    }

    .stat-card--blue .stat-icon {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }

    .stat-card--green .stat-icon {
      background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
    }

    .stat-card--orange .stat-icon {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }

    .stat-card--red .stat-icon {
      background: linear-gradient(135deg, #eb3349 0%, #f45c43 100%);
    }

    .stat-card--purple .stat-icon {
      background: linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%);
    }

    .stat-card--teal .stat-icon {
      background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    }

    .stat-content {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .stat-label {
      font-size: 0.875rem;
      color: var(--text-color-secondary);
    }

    .stat-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-color);
    }
  `]
})
export class StatCardComponent {
  label = input.required<string>();
  value = input.required<number>();
  icon = input<string>('pi-chart-line');
  color = input<'blue' | 'green' | 'orange' | 'red' | 'purple' | 'teal'>('blue');
  isCurrency = input<boolean>(false);

  formattedValue(): string {
    if (this.isCurrency()) {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
      }).format(this.value());
    }
    return this.value().toString();
  }
}
