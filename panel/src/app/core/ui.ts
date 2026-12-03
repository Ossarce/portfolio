import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

const PATHS = {
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  plus: 'M12 5v14M5 12h14',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
} as const;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path [attr.d]="d()" /></svg>`,
  styles: `:host{display:inline-flex}svg{fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}`,
})
export class Icon {
  readonly name = input.required<keyof typeof PATHS>();
  protected readonly d = computed(() => PATHS[this.name()]);
}

/** Borrar en dos pasos, en el mismo lugar: evita un diálogo modal para una acción frecuente. */
@Component({
  selector: 'app-confirm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    @if (asking()) {
      <span class="confirm" role="group" [attr.aria-label]="question()">
        <span>{{ question() }}</span>
        <button type="button" class="btn danger small" (click)="asking.set(false); confirmed.emit()">Sí, borrar</button>
        <button type="button" class="btn small" (click)="asking.set(false)">No</button>
      </span>
    } @else {
      <button type="button" class="icon-btn" [attr.aria-label]="label()" [title]="label()" (click)="asking.set(true)">
        <app-icon name="trash" />
      </button>
    }
  `,
  styles: `.confirm{display:inline-flex;align-items:center;gap:8px;font-size:14px;white-space:nowrap}`,
})
export class Confirm {
  readonly label = input.required<string>();
  readonly question = input('¿Borrar?');
  readonly confirmed = output();
  protected readonly asking = signal(false);
}
