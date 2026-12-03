import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { ChangeItem } from './change';
import { Api, Changes } from './core/api';
import { Change, PublishEvent, PublishHistory, when } from './core/models';
import { Publishing } from './publishing';

// Más que esto sin que el sitio se recompile significa que la publicación no llegó.
const BUILD_MINUTES = 10;

type Status = { text: string; tone: 'ok' | 'wait' | 'fail' | 'unknown'; hint?: string };

function group(changes: Change[]) {
  const groups = new Map<string, Change[]>();
  for (const change of changes) {
    const name = change.project_title || (change.kind === 'profile' ? 'Perfil' : change.kind === 'experience' ? 'Experiencia' : 'General');
    groups.set(name, [...(groups.get(name) ?? []), change]);
  }
  return [...groups].map(([name, items]) => ({ name, items }));
}

@Component({
  selector: 'app-publish',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChangeItem],
  template: `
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
            <p>{{ pending().length ? pending().length + (pending().length === 1 ? ' cambio' : ' cambios') + ' que el sitio todavía no muestra' : 'Nada pendiente' }}</p>
          </div>
          @if (pending().length) {
            @for (g of pendingGroups(); track g.name) {
              <h3>{{ g.name }}</h3>
              @for (change of g.items; track change.id) { <app-change [change]="change" /> }
            }
            <div class="form-actions publish-row">
              <button type="button" class="btn primary" (click)="publishing.publish()" [disabled]="publishing.state() === 'sending' || !history()?.configured" [attr.aria-busy]="publishing.state() === 'sending'">
                {{ publishing.state() === 'sending' ? 'Publicando…' : 'Publicar estos cambios' }}
              </button>
            </div>
          } @else {
            <div class="empty"><strong>El sitio está al día con lo guardado.</strong> Lo que guardes en el panel aparece aquí hasta que publiques.</div>
          }
        </section>

        <section class="block" aria-labelledby="historial-t">
          <div class="block-head">
            <h2 id="historial-t">Historial</h2>
            <p>Las últimas 20 publicaciones</p>
          </div>
          @if (history()?.events?.length) {
            <ol class="events">
              @for (event of history()!.events; track event.id; let first = $first) {
                <li>
                  <details [attr.open]="first ? '' : null">
                    <summary>
                      <span class="when">{{ when(event.created_at) }}</span>
                      <span class="count">{{ event.changes.length }} {{ event.changes.length === 1 ? 'cambio' : 'cambios' }}{{ event.user ? ' · ' + event.user : '' }}</span>
                      @if (statusOf(event); as s) { <span class="state" [attr.data-tone]="s.tone">{{ s.text }}</span> }
                      <svg class="chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                    </summary>
                    @if (statusOf(event).hint) { <p class="hint event-hint">{{ statusOf(event).hint }}</p> }
                    @for (change of event.changes; track change.id) { <app-change [change]="change" /> }
                    @empty { <p class="hint event-hint">Sin cambios registrados: se publicó para recompilar el sitio.</p> }
                  </details>
                </li>
              }
            </ol>
          } @else {
            <div class="empty"><strong>Todavía no has publicado desde el panel.</strong> Usa «Publicar» cuando termines de editar.</div>
          }
        </section>
      }
    }
  `,
  styles: `
    h3{font-size:13px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--soft);margin:18px 0 2px}
    h3:first-of-type{margin-top:0}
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
    .state{font-size:12px;font-weight:600;letter-spacing:.03em;padding:2px 8px;border-radius:3px;white-space:nowrap}
    .state[data-tone=ok]{background:var(--accent);color:var(--accent-ink)}
    .state[data-tone=wait]{border:1px dashed var(--soft);color:var(--soft)}
    .state[data-tone=fail]{background:var(--danger-tint);color:var(--danger)}
    .state[data-tone=unknown]{border:1px solid var(--hair);color:var(--soft)}
    .event-hint{padding:10px 4px}
    .events details{padding-bottom:6px}
    .events details > app-change:last-child ::ng-deep details{border-bottom:0}
    code{font-size:14px}
    .form-error{margin-bottom:20px}
    @media (max-width:760px){.events summary{grid-template-columns:1fr auto 16px}.count{grid-column:1 / -1;order:3}}
  `,
})
export default class Publish {
  private api = inject(Api);
  private changes = inject(Changes);
  protected readonly publishing = inject(Publishing);
  protected readonly when = when;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly history = signal<PublishHistory | null>(null);
  protected readonly pending = computed(() => this.history()?.pending ?? []);
  protected readonly pendingGroups = computed(() => group(this.pending()));
  private readonly builtAt = signal<Date | null>(null);
  private readonly now = signal(Date.now());

  constructor() {
    effect(() => {
      if (this.publishing.attempts()) this.load();
    });
    this.load();
    const timer = setInterval(() => {
      this.now.set(Date.now());
      if (this.history()?.events.some((event) => this.statusOf(event).tone === 'wait')) this.loadBuild();
    }, 20_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  async load() {
    try {
      const history = await this.api.get<PublishHistory>('admin/publish/');
      this.history.set(history);
      this.changes.set(history.pending.length > 0);
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
    this.loadBuild();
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
    if (this.now() - created.getTime() < BUILD_MINUTES * 60_000) return { text: 'Compilando…', tone: 'wait' };
    return {
      text: 'No llegó al sitio',
      tone: 'fail',
      hint: 'El sitio no se recompiló después de esta publicación. Revisa el workflow «Publish» en GitHub Actions y vuelve a publicar; los cambios ya están guardados.',
    };
  }
}
