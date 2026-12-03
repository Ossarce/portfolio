import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { Collection } from '../core/collection';
import { KIND_LABEL, Project, when } from '../core/models';
import { Icon } from '../core/ui';

@Component({
  selector: 'app-project-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  template: `
    <header class="page-head">
      <h1>Proyectos</h1>
      <div class="actions">
        <a class="btn primary" routerLink="/proyectos/nuevo"><app-icon name="plus" /> Nuevo proyecto</a>
      </div>
    </header>

    @switch (projects.status()) {
      @case ('loading') {
        <div class="skeleton" aria-label="Cargando proyectos"><span></span><span></span><span></span></div>
      }
      @case ('error') {
        <p class="form-error" role="alert">
          No se pudieron cargar los proyectos.
          <button type="button" class="btn small" (click)="projects.load()">Reintentar</button>
        </p>
      }
      @default {
        @if (projects.items().length) {
          <p class="hint order-hint">El orden de esta lista es el del sitio.</p>
          <table class="rows">
            <thead>
              <tr>
                <th><span class="sr">Orden</span></th>
                <th>Proyecto</th>
                <th class="hide-sm">Tipo</th>
                <th class="num hide-sm">Imágenes</th>
                <th>Estado</th>
                <th class="hide-sm">Editado</th>
              </tr>
            </thead>
            <tbody>
              @for (project of projects.items(); track project.id; let first = $first, last = $last) {
                <tr>
                  <td class="tools">
                    <span class="order">
                      <button type="button" class="icon-btn" [disabled]="first" (click)="projects.move(project, -1)" [attr.aria-label]="'Subir ' + project.title"><app-icon name="up" /></button>
                      <button type="button" class="icon-btn" [disabled]="last" (click)="projects.move(project, 1)" [attr.aria-label]="'Bajar ' + project.title"><app-icon name="down" /></button>
                    </span>
                  </td>
                  <td class="main">
                    <a [routerLink]="['/proyectos', project.id]">{{ project.title }}</a>
                    <small>{{ project.summary }}</small>
                  </td>
                  <td class="hide-sm">{{ kind[project.kind] }}</td>
                  <td class="num hide-sm">{{ project.image_count }}</td>
                  <td><span class="pill" [class.on]="project.published" [class.off]="!project.published">{{ project.published ? 'Publicado' : 'Borrador' }}</span></td>
                  <td class="hide-sm when">{{ when(project.updated_at) }}</td>
                </tr>
              }
            </tbody>
          </table>
          @if (projects.listError()) {
            <p class="form-error" role="alert">{{ projects.listError() }}</p>
          }
        } @else {
          <div class="empty">
            <strong>Todavía no hay proyectos.</strong>
            Crea el primero con «Nuevo proyecto». Queda como borrador hasta que lo marques como publicado.
          </div>
        }
      }
    }
  `,
  styles: `
    .order-hint{margin:-12px 0 8px}
    .main small{max-width:52ch}
    .when{font-size:14px;color:var(--soft);white-space:nowrap}
    .form-error{margin-top:12px}
  `,
})
export default class ProjectList {
  protected readonly kind = KIND_LABEL;
  protected readonly when = when;
  protected readonly projects = new Collection<Project>(inject(Api), 'projects', { blank: () => ({}) });

  constructor() {
    this.projects.load();
  }
}
