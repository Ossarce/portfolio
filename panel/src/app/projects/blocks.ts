import { ChangeDetectionStrategy, Component, OnInit, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Collection } from '../core/collection';
import { Result, Section } from '../core/models';
import { TextEditor } from '../core/text-editor';
import { Confirm, Icon } from '../core/ui';

@Component({
  selector: 'app-sections',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, Confirm, Icon, TextEditor],
  template: `
    <section class="block" id="secciones" aria-labelledby="secciones-t">
      <div class="block-head">
        <h2 id="secciones-t">Secciones</h2>
        <p>El cuerpo de la hoja: contexto, qué hice, cómo funciona.</p>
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
                    <div class="text"><strong>{{ item.title }}</strong><span>{{ item.body }}</span></div>
                    <span class="row-tools">
                      <button type="button" class="btn small" (click)="c.edit(item)">Editar</button>
                      <app-confirm [label]="'Borrar ' + item.title" question="¿Borrar esta sección?" (confirmed)="c.remove(item)" />
                    </span>
                  </div>
                }
              </li>
            } @empty {
              <li class="none">Sin secciones. La hoja muestra solo la introducción.</li>
            }
          </ol>
          @if (c.listError()) { <p class="form-error" role="alert">{{ c.listError() }}</p> }
          @if (c.editing() === 'new') {
            <ng-container *ngTemplateOutlet="form" />
          } @else {
            <button type="button" class="btn add" (click)="c.edit(null)"><app-icon name="plus" /> Agregar sección</button>
          }
        }
      }
      <ng-template #form>
        <form class="editor" (ngSubmit)="c.save()">
          <label class="field">
            <span>Título</span>
            <input name="title" [(ngModel)]="c.draft.title" maxlength="120" required [attr.aria-invalid]="!!c.error('title')" />
            @if (c.error('title')) { <span class="err">{{ c.error('title') }}</span> }
          </label>
          <div class="field">
            <span>Contenido</span>
            <app-text-editor [(value)]="c.draft.body" label="Contenido" [rows]="10" [invalid]="!!c.error('body')" />
            @if (c.error('body')) { <span class="err">{{ c.error('body') }}</span> }
          </div>
          @if (c.formError()) { <p class="form-error" role="alert">{{ c.formError() }}</p> }
          <div class="form-actions">
            <button class="btn primary" [disabled]="c.saving()">{{ c.saving() ? 'Guardando…' : 'Guardar sección' }}</button>
            <button type="button" class="btn link" (click)="c.cancel()">Cancelar</button>
          </div>
        </form>
      </ng-template>
    </section>
  `,
})
export class Sections implements OnInit {
  private api = inject(Api);
  readonly project = input.required<number>();
  protected c!: Collection<Section, Pick<Section, 'title' | 'body'>>;

  ngOnInit() {
    this.c = new Collection<Section, Pick<Section, 'title' | 'body'>>(this.api, 'sections', {
      params: { project: this.project() },
      blank: () => ({ title: '', body: '' }),
      toDraft: ({ title, body }) => ({ title, body }),
      toPayload: ({ title, body }) => ({ title, body }),
    });
    this.c.load();
  }
}

@Component({
  selector: 'app-results',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, Confirm, Icon],
  template: `
    <section class="block" id="resultados" aria-labelledby="resultados-t">
      <div class="block-head">
        <h2 id="resultados-t">Resultados</h2>
        <p>Métricas del proyecto. Sin valor se muestran como «por confirmar».</p>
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
                      <button type="button" class="icon-btn" [disabled]="first" (click)="c.move(item, -1)" [attr.aria-label]="'Subir ' + item.label"><app-icon name="up" /></button>
                      <button type="button" class="icon-btn" [disabled]="last" (click)="c.move(item, 1)" [attr.aria-label]="'Bajar ' + item.label"><app-icon name="down" /></button>
                    </span>
                    <div class="text result">
                      <strong>{{ item.label }}</strong>
                      @if (item.value) { <b>{{ item.value }}</b> } @else { <span class="pill off">por confirmar</span> }
                    </div>
                    <span class="row-tools">
                      <button type="button" class="btn small" (click)="c.edit(item)">Editar</button>
                      <app-confirm [label]="'Borrar ' + item.label" question="¿Borrar este resultado?" (confirmed)="c.remove(item)" />
                    </span>
                  </div>
                }
              </li>
            } @empty {
              <li class="none">Sin resultados. La sección no aparece en la hoja.</li>
            }
          </ol>
          @if (c.listError()) { <p class="form-error" role="alert">{{ c.listError() }}</p> }
          @if (c.editing() === 'new') {
            <ng-container *ngTemplateOutlet="form" />
          } @else {
            <button type="button" class="btn add" (click)="c.edit(null)"><app-icon name="plus" /> Agregar resultado</button>
          }
        }
      }
      <ng-template #form>
        <form class="editor" (ngSubmit)="c.save()">
          <div class="grid-2">
            <label class="field">
              <span>Métrica</span>
              <input name="label" [(ngModel)]="c.draft.label" maxlength="160" required placeholder="Tiempo de respuesta del modelo" [attr.aria-invalid]="!!c.error('label')" />
              @if (c.error('label')) { <span class="err">{{ c.error('label') }}</span> }
            </label>
            <label class="field">
              <span>Valor <em>· vacío si aún no tienes la cifra</em></span>
              <input name="value" [(ngModel)]="c.draft.value" maxlength="80" placeholder="−80 %" />
            </label>
          </div>
          @if (c.formError()) { <p class="form-error" role="alert">{{ c.formError() }}</p> }
          <div class="form-actions">
            <button class="btn primary" [disabled]="c.saving()">{{ c.saving() ? 'Guardando…' : 'Guardar resultado' }}</button>
            <button type="button" class="btn link" (click)="c.cancel()">Cancelar</button>
          </div>
        </form>
      </ng-template>
    </section>
  `,
  styles: `.result{display:flex;justify-content:space-between;gap:16px;align-items:baseline}.result b{font-weight:700;white-space:nowrap}`,
})
export class Results implements OnInit {
  private api = inject(Api);
  readonly project = input.required<number>();
  protected c!: Collection<Result>;

  ngOnInit() {
    this.c = new Collection<Result>(this.api, 'results', {
      params: { project: this.project() },
      blank: () => ({ label: '', value: '' }),
      toPayload: ({ label, value }) => ({ label, value }),
    });
    this.c.load();
  }
}
