import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Collection } from '../core/collection';
import { Decision, lines } from '../core/models';
import { Confirm, Icon } from '../core/ui';

interface OptionDraft {
  label: string;
  points: string;
  chosen: boolean;
}

interface DecisionDraft {
  title: string;
  rationale: string;
  options: OptionDraft[];
}

@Component({
  selector: 'app-decisions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, Confirm, Icon],
  template: `
    <section class="block" id="decisiones" aria-labelledby="decisiones-t">
      <div class="block-head">
        <h2 id="decisiones-t">Decisiones</h2>
        <p>Qué opciones comparaste, cuál elegiste y por qué.</p>
      </div>
      @switch (c.status()) {
        @case ('loading') { <div class="skeleton"><span></span></div> }
        @case ('error') { <p class="form-error" role="alert">No se pudieron cargar. <button type="button" class="btn small" (click)="c.load()">Reintentar</button></p> }
        @default {
          <ol class="list">
            @for (item of c.items(); track item.id; let first = $first, last = $last) {
              <li>
                @if (c.editing() === item.id) {
                  <ng-container *ngTemplateOutlet="form" />
                } @else {
                  <div class="item">
                    <span class="order">
                      <button type="button" class="icon-btn" [disabled]="first" (click)="c.move(item, -1)" [attr.aria-label]="'Subir ' + item.title"><app-icon name="up" /></button>
                      <button type="button" class="icon-btn" [disabled]="last" (click)="c.move(item, 1)" [attr.aria-label]="'Bajar ' + item.title"><app-icon name="down" /></button>
                    </span>
                    <div class="text">
                      <strong>{{ item.title }}</strong>
                      <span>{{ summary(item) }}</span>
                    </div>
                    <span class="row-tools">
                      <button type="button" class="btn small" (click)="c.edit(item)">Editar</button>
                      <app-confirm [label]="'Borrar ' + item.title" question="¿Borrar esta decisión?" (confirmed)="c.remove(item)" />
                    </span>
                  </div>
                }
              </li>
            } @empty {
              <li class="none">Sin decisiones. La sección no aparece en la hoja.</li>
            }
          </ol>
          @if (c.listError()) { <p class="form-error" role="alert">{{ c.listError() }}</p> }
          @if (c.editing() === 'new') {
            <ng-container *ngTemplateOutlet="form" />
          } @else {
            <button type="button" class="btn add" (click)="c.edit(null)"><app-icon name="plus" /> Agregar decisión</button>
          }
        }
      }
      <ng-template #form>
        <form class="editor" (ngSubmit)="c.save()">
          <label class="field">
            <span>Decisión</span>
            <input name="title" [(ngModel)]="c.draft.title" maxlength="160" required placeholder="Dónde cifrar los datos de pacientes" [attr.aria-invalid]="!!c.error('title')" />
            @if (c.error('title')) { <span class="err">{{ c.error('title') }}</span> }
          </label>
          <label class="field">
            <span>Por qué <em>· {{ c.draft.rationale.length }}/300</em></span>
            <textarea name="rationale" [(ngModel)]="c.draft.rationale" maxlength="300" rows="3" required [attr.aria-invalid]="!!c.error('rationale')"></textarea>
            @if (c.error('rationale')) { <span class="err">{{ c.error('rationale') }}</span> }
          </label>

          <fieldset>
            <legend>Opciones comparadas <em>· marca la elegida</em></legend>
            @for (option of c.draft.options; track $index; let i = $index) {
              <div class="option" [class.chosen]="option.chosen">
                <label class="check">
                  <input type="radio" [name]="'chosen'" [checked]="option.chosen" (change)="choose(i)" [attr.aria-label]="'Elegir opción ' + (i + 1)" />
                  {{ option.chosen ? 'Elegida' : 'Elegir' }}
                </label>
                <label class="field">
                  <span>Opción {{ i + 1 }}</span>
                  <input [name]="'label' + i" [(ngModel)]="option.label" maxlength="120" required />
                </label>
                <label class="field">
                  <span>Puntos <em>· uno por línea</em></span>
                  <textarea [name]="'points' + i" [(ngModel)]="option.points" rows="3"></textarea>
                </label>
                <button type="button" class="icon-btn" [disabled]="c.draft.options.length <= 2" (click)="removeOption(i)" [attr.aria-label]="'Quitar opción ' + (i + 1)"><app-icon name="trash" /></button>
              </div>
            }
            <button type="button" class="btn small" (click)="addOption()"><app-icon name="plus" /> Agregar opción</button>
            @if (c.error('options')) { <span class="err">{{ c.error('options') }}</span> }
          </fieldset>

          @if (c.formError()) { <p class="form-error" role="alert">{{ c.formError() }}</p> }
          <div class="form-actions">
            <button class="btn primary" [disabled]="c.saving()">{{ c.saving() ? 'Guardando…' : 'Guardar decisión' }}</button>
            <button type="button" class="btn link" (click)="c.cancel()">Cancelar</button>
          </div>
        </form>
      </ng-template>
    </section>
  `,
  styles: `
    fieldset{border:0;display:grid;gap:12px}
    legend{font-size:14px;font-weight:600;margin-bottom:8px}
    legend em{font-style:normal;font-weight:400;color:var(--soft)}
    .option{display:grid;grid-template-columns:96px minmax(0,1fr) minmax(0,1.4fr) auto;gap:12px;align-items:start;padding:12px;border:1px solid var(--hair);border-radius:3px;background:var(--paper)}
    .option.chosen{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
    .option .check{padding-top:30px;font-size:14px}
    .option .icon-btn{margin-top:26px}
    fieldset > .btn{justify-self:start}
    @media (max-width:760px){.option{grid-template-columns:1fr auto}.option .field{grid-column:1 / -1}.option .check,.option .icon-btn{padding-top:0;margin-top:0}}
  `,
})
export class Decisions implements OnInit {
  private api = inject(Api);
  readonly project = input.required<number>();
  protected c!: Collection<Decision, DecisionDraft>;

  ngOnInit() {
    this.c = new Collection<Decision, DecisionDraft>(this.api, 'decisions', {
      params: { project: this.project() },
      blank: () => ({
        title: '',
        rationale: '',
        options: [
          { label: '', points: '', chosen: true },
          { label: '', points: '', chosen: false },
        ],
      }),
      toDraft: (decision) => ({
        title: decision.title,
        rationale: decision.rationale,
        options: decision.options.map((option) => ({ ...option, points: option.points.join('\n') })),
      }),
      toPayload: (draft) => ({
        ...draft,
        options: draft.options.map((option) => ({ ...option, points: lines(option.points) })),
      }),
    });
    this.c.load();
  }

  protected summary(decision: Decision) {
    const chosen = decision.options.find((option) => option.chosen);
    const others = decision.options.filter((option) => !option.chosen).map((option) => option.label);
    return `${chosen?.label ?? 'Sin elegida'} · frente a ${others.join(', ')}`;
  }

  protected choose(index: number) {
    this.c.draft.options.forEach((option, i) => (option.chosen = i === index));
  }

  protected addOption() {
    this.c.draft.options.push({ label: '', points: '', chosen: false });
  }

  protected removeOption(index: number) {
    const [removed] = this.c.draft.options.splice(index, 1);
    if (removed.chosen) this.c.draft.options[0].chosen = true;
  }
}
