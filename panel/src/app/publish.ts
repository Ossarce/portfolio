import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeItem } from './change';
import { Api, errorsOf, formError } from './core/api';
import { Change, PublishEvent, PublishHistory, when } from './core/models';
import { Publishing } from './publishing';

// Más que esto sin que el sitio se recompile significa que la publicación no llegó.
const BUILD_MINUTES = 4;

type Status = { text: string; tone: 'ok' | 'wait' | 'fail' | 'unknown'; hint?: string };

function group(changes: Change[]) {
  const groups = new Map<string, { key: string; name: string; projectId: number | null; items: Change[] }>();
  for (const change of changes) {
    const key = change.project_id !== null ? `project:${change.project_id}` : `scope:${change.kind === 'profile' || change.kind === 'experience' ? change.kind : 'general'}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push(change);
    } else {
      const name = change.project_title || (change.project_id !== null ? `Proyecto #${change.project_id}` : change.kind === 'profile' ? 'Perfil' : change.kind === 'experience' ? 'Experiencia' : 'General');
      groups.set(key, { key, name, projectId: change.project_id, items: [change] });
    }
  }
  const counts = new Map<string, number>();
  for (const { name } of groups.values()) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...groups.values()].map((g) => ({ ...g, name: g.projectId !== null && counts.get(g.name)! > 1 ? `${g.name} (#${g.projectId})` : g.name }));
}

@Component({
  selector: 'app-publish',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChangeItem, NgTemplateOutlet],
  template: `
    <ng-template #groups let-items let-allowUndo="allowUndo">
      @for (g of items; track g.key) {
        <div class="change-group">
          <h3>{{ g.name }}</h3>
          @for (change of g.items; track change.id) {
            <app-change [change]="change" [allowUndo]="!!allowUndo"
              [undoBusy]="publishing.reverting() === change.id"
              [undoBlocked]="publishing.reverting() !== null || publishing.state() === 'sending'"
              (undoRequested)="undo(change)" />
          }
        </div>
      }
    </ng-template>
    <header class="page-head">
      <h1>Publicaciones</h1>
      <p class="meta">Publicar recompila el sitio con lo guardado en el panel. Tarda uno o dos minutos.</p>
    </header>
    @switch (status()) {
      @case ('loading') { <div class="skeleton"><span></span><span></span><span></span></div> }
      @case ('error') { <p class="form-error" role="alert">No se pudo cargar el historial. <button type="button" class="btn small" (click)="load()">Reintentar</button></p> }
      @default {
        @if (!history()?.configured) {
          <p class="form-error">Publicar no está configurado en este ambiente: faltan <code>GITHUB_TOKEN</code> y <code>GITHUB_REPO</code> en <code>backend/.env</code>.</p>
        }

        <section class="block" aria-labelledby="pendiente-t">
          <div class="block-head">
            <h2 id="pendiente-t">Pendiente de publicar</h2>
            <p>{{ pending().length ? pending().length + (pending().length === 1 ? ' cambio' : ' cambios') + ' sin enviar desde el panel' : 'Nada pendiente' }}</p>
          </div>
          <div role="status" aria-live="polite">{{ undoMessage() }}</div>
          @if (undoError()) { <p class="form-error" role="alert">{{ undoError() }}</p> }
          @if (pending().length) {
            @if (hasUndoLimitations()) {
              <p class="hint">Solo se pueden revertir los cambios que guardaron los datos necesarios. No se restauran borrados ni archivos.</p>
            }
            <ng-container [ngTemplateOutlet]="groups" [ngTemplateOutletContext]="{ $implicit: pendingGroups(), allowUndo: true }" />
            <div class="form-actions publish-row">
              <button type="button" class="btn primary" (click)="publishing.publish()" [disabled]="!publishing.canPublish() || !history()?.configured" [attr.aria-busy]="publishing.state() === 'sending'">
                {{ publishing.state() === 'sending' ? 'Publicando…' : 'Publicar estos cambios' }}
              </button>
            </div>
          } @else {
            <div class="empty"><strong>No hay cambios pendientes de enviar.</strong> Revisa el historial para ver si una publicación ya llegó al sitio.</div>
          }
        </section>

        <section class="block" aria-labelledby="historial-t">
          <div class="block-head">
            <h2 id="historial-t" #historyTitle tabindex="-1">Historial</h2>
            <p>Las últimas 20 publicaciones</p>
          </div>
          @if (events().length) {
            <ol class="events">
              @for (entry of events(); track entry.event.id; let first = $first) {
                @let event = entry.event;
                <li>
                  <details [attr.open]="first || canRetry(event) ? '' : null">
                    <summary>
                      <span class="when">{{ when(event.created_at) }}</span>
                      <span class="count">
                        @if (event.ok && event.detail) { {{ event.detail }} · }
                        {{ event.changes.length }} {{ event.changes.length === 1 ? 'cambio' : 'cambios' }}
                        @if (event.user) { · {{ event.ok ? 'Publicado por' : 'Intento de' }} {{ event.user }} }
                      </span>
                      @if (statusOf(event); as s) { <span class="state" [attr.data-tone]="s.tone">{{ s.text }}</span> }
                      <svg class="chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                      @if (entry.groups.length) {
                        <span class="targets">
                          @for (g of entry.groups; track g.key; let last = $last) {
                            <span>{{ g.name }}: {{ g.items.length }}{{ last ? '' : ' · ' }}</span>
                          }
                        </span>
                      }
                    </summary>
                    @if (statusOf(event).hint) { <p class="hint event-hint">{{ statusOf(event).hint }}</p> }
                    @if (canRetry(event)) {
                      <p class="event-hint retry">
                        <button type="button" class="btn small" (click)="retry(event)" [disabled]="publishing.reverting() !== null" [attr.aria-busy]="publishing.state() === 'sending'">
                          {{ publishing.state() === 'sending' ? 'Reintentando…' : 'Reintentar' }}
                        </button>
                        @if (publishing.state() === 'error') { <span class="retry-error">{{ publishing.message() }}</span> }
                        @if (pending().length) { <span class="hint">También publicará lo que tienes pendiente.</span> }
                      </p>
                    }
                    @if (entry.groups.length) {
                      <ng-container [ngTemplateOutlet]="groups" [ngTemplateOutletContext]="{ $implicit: entry.groups }" />
                    } @else {
                      <p class="hint event-hint">{{ event.ok ? (event.detail ? 'Se volvió a enviar lo ya guardado, sin cambios nuevos.' : 'No se registraron cambios en esta publicación.') : 'El intento falló y no consumió los cambios pendientes.' }}</p>
                    }
                  </details>
                </li>
              }
            </ol>
          } @else {
            <div class="empty"><strong>Todavía no has publicado desde el panel.</strong> Usa «Publicar» cuando termines de editar.</div>
          }
        </section>
        @if (revertedGroups().length) {
          <section class="block" aria-labelledby="revertidos-t">
            <div class="block-head">
              <h2 id="revertidos-t">Cambios revertidos</h2>
              <p>Últimos 20 cambios que se deshicieron antes de enviarlos.</p>
            </div>
            <ng-container [ngTemplateOutlet]="groups" [ngTemplateOutletContext]="{ $implicit: revertedGroups() }" />
          </section>
        }
      }
    }
  `,
  styles: `
    .change-group{margin-top:14px}
    .change-group h3{font-size:14px;font-weight:700;margin:0;padding:0 4px 4px;overflow-wrap:anywhere}
    .publish-row{margin-top:18px}
    .events{list-style:none;border-top:1px solid var(--hair)}
    .events > li{border-bottom:1px solid var(--hair)}
    .events summary{display:grid;grid-template-columns:200px minmax(0,1fr) auto 16px;gap:12px;align-items:baseline;padding:12px 4px;cursor:pointer;list-style:none;font-size:15px}
    .events summary::-webkit-details-marker{display:none}
    .events summary:hover{background:var(--tint)}
    .events details[open] > summary{border-bottom:1px solid var(--hair)}
    .when{font-weight:600}
    .chev{fill:none;stroke:var(--soft);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;align-self:center;transition:transform .15s}
    .events details[open] > summary .chev{transform:rotate(90deg)}
    @media (prefers-reduced-motion:reduce){.chev{transition:none}}
    .count{color:var(--soft);font-size:14px}
    .targets{grid-column:1 / -1;display:flex;flex-wrap:wrap;column-gap:.3em;color:var(--soft);font-size:14px;overflow-wrap:anywhere}
    .targets span{min-width:0}
    .state{font-size:12px;font-weight:600;letter-spacing:.03em;padding:2px 8px;border-radius:3px;white-space:nowrap}
    .state[data-tone=ok]{background:var(--accent);color:var(--accent-ink)}
    .state[data-tone=wait]{border:1px dashed var(--soft);color:var(--soft)}
    .state[data-tone=fail]{background:var(--danger-tint);color:var(--danger)}
    .state[data-tone=unknown]{border:1px solid var(--hair);color:var(--soft)}
    .event-hint{padding:10px 4px}
    .retry{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding-top:0}
    .retry-error{font-size:14px;color:var(--danger)}
    h2:focus{outline:none}
    .events details{padding-bottom:6px}

    code{font-size:14px}
    .form-error{margin-bottom:20px}
    @media (max-width:760px){.events summary{grid-template-columns:minmax(0,1fr) auto 16px;gap:4px 10px}.count{grid-column:1 / -1;order:3}.targets{order:4}}
  `,
})
export default class Publish {
  private api = inject(Api);
  protected readonly publishing = inject(Publishing);
  protected readonly when = when;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly history = signal<PublishHistory | null>(null);
  protected readonly pending = computed(() => this.history()?.pending ?? []);
  protected readonly hasUndoLimitations = computed(() => this.pending().some((change) => !change.undoable));
  protected readonly pendingGroups = computed(() => group(this.pending()));
  protected readonly events = computed(() => (this.history()?.events ?? []).map((event) => ({ event, groups: group(event.changes) })));
  protected readonly revertedGroups = computed(() => group(this.history()?.reverted ?? []));
  protected readonly undoMessage = signal('');
  protected readonly undoError = signal('');
  private readonly builtAt = signal<Date | null>(null);
  private readonly now = signal(Date.now());
  private readonly latestSent = computed(() => this.history()?.events.find((event) => event.ok)?.id);
  private readonly historyTitle = viewChild<ElementRef<HTMLElement>>('historyTitle');

  constructor() {
    effect(() => {
      if (this.publishing.attempts()) this.load();
    });
    this.load();
    const timer = setInterval(() => {
      this.now.set(Date.now());
      const latest = this.history()?.events.find((event) => event.id === this.latestSent());
      // Sigue consultando aunque ya figure como no llegada: puede haber esperado detrás de un deploy.
      if (latest && this.statusOf(latest).tone !== 'ok') this.loadBuild();
    }, 20_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async load() {
    try {
      const history = await this.api.get<PublishHistory>('admin/publish/');
      this.history.set(history);
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
    this.loadBuild();
  }

  protected async undo(change: Change) {
    this.undoMessage.set('');
    this.undoError.set('');
    try {
      if (await this.publishing.undo(change.id)) {
        this.undoMessage.set('Cambio revertido. Ya no está pendiente de publicar.');
        await this.load();
      }
    } catch (error) {
      this.undoError.set(formError(errorsOf(error)) ?? 'No se pudo revertir este cambio.');
    }
  }

  protected canRetry(event: PublishEvent) {
    return event.id === this.latestSent() && this.statusOf(event).tone === 'fail';
  }

  protected async retry(event: PublishEvent) {
    if (this.publishing.state() === 'sending') return;
    await this.loadBuild();
    if (this.canRetry(event)) {
      await this.publishing.retry(event.id);
      await this.load();
    }
    // Si el botón desaparece, el foco del teclado volvería al inicio de la página.
    if (!this.canRetry(event)) this.historyTitle()?.nativeElement.focus();
  }

  private async loadBuild() {
    try {
      const response = await fetch('/build.json', { cache: 'no-store' });
      const data = response.ok ? await response.json() : null;
      this.builtAt.set(data?.built_at ? new Date(data.built_at) : null);
    } catch {
      this.builtAt.set(null);
    }
  }

  protected statusOf(event: PublishEvent): Status {
    if (!event.ok) return { text: 'No se envió', tone: 'fail', hint: event.detail };
    const created = new Date(event.created_at);
    const built = this.builtAt();
    if (!built) return { text: 'Enviada', tone: 'unknown', hint: 'No se pudo leer cuándo se compiló el sitio por última vez.' };
    if (built >= created) return { text: 'En el sitio', tone: 'ok' };
    if (event.id !== this.latestSent()) {
      return { text: 'Incluida en la siguiente', tone: 'unknown', hint: 'El sitio aún no se recompila. Sus cambios salen con la publicación más reciente.' };
    }
    if (this.now() - created.getTime() < BUILD_MINUTES * 60_000) return { text: 'Compilando…', tone: 'wait' };
    return {
      text: 'No llegó al sitio',
      tone: 'fail',
      hint: 'El sitio no se recompiló después de esta publicación. Tus cambios están guardados: reintenta el envío. Si vuelve a fallar, revisa el workflow «Publish» en GitHub Actions.',
    };
  }
}
