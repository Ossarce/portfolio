import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from './core/api';
import { Collection } from './core/collection';
import { Experience as Job } from './core/models';
import { Confirm, Icon } from './core/ui';

const monthYear = new Intl.DateTimeFormat('es-CL', { month: 'short', year: 'numeric' });

@Component({
  selector: 'app-experience',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, Confirm, Icon],
  template: `
    <header class="page-head">
      <h1>Experiencia</h1>
      <div class="actions">
        @if (c.editing() !== 'new') {
          <button type="button" class="btn primary" (click)="c.edit(null)"><app-icon name="plus" /> Agregar cargo</button>
        }
      </div>
    </header>
    @switch (c.status()) {
      @case ('loading') { <div class="skeleton"><span></span><span></span></div> }
      @case ('error') { <p class="form-error" role="alert">No se pudo cargar la experiencia. <button type="button" class="btn small" (click)="c.load()">Reintentar</button></p> }
      @default {
        @if (c.editing() === 'new') {
          <ng-container *ngTemplateOutlet="form" />
        }
        @if (c.items().length) {
          <ol class="list">
            @for (job of c.items(); track job.id; let first = $first, last = $last) {
              <li>
                @if (c.editing() === job.id) {
                  <ng-container *ngTemplateOutlet="form" />
                } @else {
                  <div class="item">
                    <span class="order">
                      <button type="button" class="icon-btn" [disabled]="first" (click)="c.move(job, -1)" [attr.aria-label]="'Subir ' + job.role"><app-icon name="up" /></button>
                      <button type="button" class="icon-btn" [disabled]="last" (click)="c.move(job, 1)" [attr.aria-label]="'Bajar ' + job.role"><app-icon name="down" /></button>
                    </span>
                    <div class="text">
                      <strong>{{ job.role }} · {{ job.company }}</strong>
                      <span>{{ period(job) }}{{ job.location ? ' · ' + job.location : '' }}</span>
                    </div>
                    <span class="row-tools">
                      <button type="button" class="btn small" (click)="c.edit(job)">Editar</button>
                      <app-confirm [label]="'Borrar ' + job.role" question="¿Borrar este cargo?" (confirmed)="c.remove(job)" />
                    </span>
                  </div>
                }
              </li>
            }
          </ol>
          @if (c.listError()) { <p class="form-error" role="alert">{{ c.listError() }}</p> }
        } @else if (c.editing() !== 'new') {
          <div class="empty"><strong>Sin experiencia cargada.</strong> Agrega tus cargos; el más reciente va primero.</div>
        }
      }
    }
    <ng-template #form>
      <form class="editor" (ngSubmit)="c.save()">
        <div class="grid-2">
          <label class="field">
            <span>Cargo</span>
            <input name="role" [(ngModel)]="c.draft.role" maxlength="120" required [attr.aria-invalid]="!!c.error('role')" />
            @if (c.error('role')) { <span class="err">{{ c.error('role') }}</span> }
          </label>
          <label class="field">
            <span>Empresa</span>
            <input name="company" [(ngModel)]="c.draft.company" maxlength="120" required [attr.aria-invalid]="!!c.error('company')" />
            @if (c.error('company')) { <span class="err">{{ c.error('company') }}</span> }
          </label>
          <label class="field">
            <span>Inicio</span>
            <input name="start" type="date" [(ngModel)]="c.draft.start" required [attr.aria-invalid]="!!c.error('start')" />
            @if (c.error('start')) { <span class="err">{{ c.error('start') }}</span> }
          </label>
          <label class="field">
            <span>Término <em>· vacío si sigues ahí</em></span>
            <input name="end" type="date" [(ngModel)]="c.draft.end" [attr.aria-invalid]="!!c.error('end')" />
            @if (c.error('end')) { <span class="err">{{ c.error('end') }}</span> }
          </label>
        </div>
        <label class="field">
          <span>Ubicación <em>· opcional</em></span>
          <input name="location" [(ngModel)]="c.draft.location" maxlength="80" />
        </label>
        <label class="field">
          <span>Resumen <em>· opcional</em></span>
          <textarea name="summary" [(ngModel)]="c.draft.summary" rows="4"></textarea>
        </label>
        @if (c.formError()) { <p class="form-error" role="alert">{{ c.formError() }}</p> }
        <div class="form-actions">
          <button class="btn primary" [disabled]="c.saving()">{{ c.saving() ? 'Guardando…' : 'Guardar cargo' }}</button>
          <button type="button" class="btn link" (click)="c.cancel()">Cancelar</button>
        </div>
      </form>
    </ng-template>
  `,
  styles: `.editor{margin-bottom:20px}`,
})
export default class Experience {
  protected readonly c = new Collection<Job>(inject(Api), 'experience', {
    blank: () => ({ company: '', role: '', location: '', start: '', end: null, summary: '' }),
    toPayload: ({ id, order, ...job }) => ({ ...job, end: job.end || null }),
  });

  constructor() {
    this.c.load();
  }

  protected period(job: Job) {
    const date = (iso: string) => monthYear.format(new Date(`${iso}T12:00:00`));
    return `${date(job.start)} – ${job.end ? date(job.end) : 'actual'}`;
  }
}
