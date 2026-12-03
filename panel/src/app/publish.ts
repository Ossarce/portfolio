import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { Api, Changes } from './core/api';
import { PublishEvent, when } from './core/models';
import { Publishing } from './publishing';

interface History {
  configured: boolean;
  events: PublishEvent[];
}

@Component({
  selector: 'app-publish',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <h1>Publicaciones</h1>
      <p class="meta">Publicar recompila el sitio con lo guardado en el panel. Tarda uno o dos minutos.</p>
    </header>
    @switch (status()) {
      @case ('loading') { <div class="skeleton"><span></span><span></span></div> }
      @case ('error') { <p class="form-error" role="alert">No se pudo cargar el historial. <button type="button" class="btn small" (click)="load()">Reintentar</button></p> }
      @default {
        @if (!history()?.configured) {
          <p class="form-error">Publicar no está configurado en este ambiente: faltan <code>GITHUB_TOKEN</code> y <code>GITHUB_REPO</code> en <code>backend/.env</code>.</p>
        }
        <p class="state">
          {{ changes.pending() ? 'Hay cambios guardados que el sitio todavía no muestra.' : 'El sitio está al día con lo guardado en este navegador.' }}
        </p>
        @if (history()?.events?.length) {
          <table class="rows">
            <thead><tr><th>Fecha</th><th>Usuario</th><th>Resultado</th></tr></thead>
            <tbody>
              @for (event of history()!.events; track event.id) {
                <tr>
                  <td>{{ when(event.created_at) }}</td>
                  <td>{{ event.user ?? '—' }}</td>
                  <td>
                    @if (event.ok) { <span class="pill on">Enviada</span> }
                    @else { <span class="fail">No se envió: {{ event.detail }}</span> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <p class="hint foot">«Enviada» significa que GitHub recibió el pedido. Si el sitio no cambia, revisa el workflow «Publish» en GitHub Actions.</p>
        } @else {
          <div class="empty"><strong>Todavía no has publicado desde el panel.</strong> Usa «Publicar» arriba cuando termines de editar.</div>
        }
      }
    }
  `,
  styles: `
    .state{font-size:15px;margin-bottom:20px}
    .fail{color:var(--danger);font-size:14px}
    .foot{margin-top:12px}
    code{font-size:14px}
    .form-error{margin-bottom:20px}
  `,
})
export default class Publish {
  private api = inject(Api);
  protected readonly changes = inject(Changes);
  private publishing = inject(Publishing);
  protected readonly when = when;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly history = signal<History | null>(null);

  constructor() {
    effect(() => {
      if (this.publishing.attempts()) this.load();
    });
    this.load();
  }

  async load() {
    try {
      this.history.set(await this.api.get<History>('admin/publish/'));
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }
}
