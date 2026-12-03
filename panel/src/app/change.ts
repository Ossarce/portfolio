import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { listDiff, wordDiff } from './core/diff';
import { Change, when } from './core/models';

const KINDS: Record<string, string> = {
  project: 'Datos',
  image: 'Galería',
  section: 'Sección',
  decision: 'Decisión',
  result: 'Resultado',
  experience: 'Experiencia',
  profile: 'Perfil',
};

const ACTIONS: Record<Change['action'], string> = {
  created: 'Creación',
  updated: 'Edición',
  deleted: 'Borrado',
  reordered: 'Orden',
};

const FIELDS: Record<string, string> = {
  title: 'Título',
  slug: 'Dirección',
  kind: 'Tipo',
  summary: 'Resumen',
  intro: 'Introducción',
  highlights: 'Puntos destacados',
  technologies: 'Tecnologías',
  repo_url: 'Repositorio',
  live_url: 'Sitio en vivo',
  cover: 'Portada',
  cover_alt: 'Texto alternativo de la portada',
  published: 'Publicado',
  image: 'Imagen',
  alt: 'Texto alternativo',
  caption: 'Leyenda',
  body: 'Contenido',
  rationale: 'Por qué',
  options: 'Opciones',
  order: 'Orden',
  label: 'Métrica',
  value: 'Valor',
  name: 'Nombre',
  role: 'Rol',
  headline: 'Titular',
  about: 'Sobre mí',
  location: 'Ubicación',
  email: 'Correo',
  github_url: 'GitHub',
  linkedin_url: 'LinkedIn',
  open_to_freelance: 'Disponible para freelance',
  company: 'Empresa',
  start: 'Inicio',
  end: 'Término',
};

const FILES = new Set(['cover', 'image']);
type OrderedItem = { id: number; label: string };
type Option = { label: string; points: string[]; chosen: boolean };

type View =
  | { type: 'text'; before: string; after: string; pieces: ReturnType<typeof wordDiff> }
  | { type: 'list'; added: string[]; removed: string[] }
  | { type: 'order'; moves: { id: number; label: string; from: number; to: number }[] }
  | { type: 'options'; before: Option[]; after: Option[]; chosenBefore: string; chosenAfter: string }
  | { type: 'plain'; before: string; after: string };

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (value === true) return 'Sí';
  if (value === false) return 'No';
  if (Array.isArray(value)) return value.map(show).join(' · ');
  if (typeof value === 'object') {
    const option = value as { label?: string; chosen?: boolean };
    if (option.label !== undefined) return option.chosen ? `${option.label} (elegida)` : option.label;
    return JSON.stringify(value);
  }
  return String(value);
}

function view(field: string, [before, after]: [unknown, unknown]): View {
  if (FILES.has(field)) {
    const text = !before ? 'Agregada' : !after ? 'Quitada' : 'Reemplazada';
    return { type: 'plain', before: '', after: text };
  }
  if (field === 'order' && Array.isArray(before) && Array.isArray(after)) {
    const original = new Map((before as OrderedItem[]).map((item, index) => [item.id, index + 1]));
    const moves = (after as OrderedItem[]).flatMap((item, index) => {
      const from = original.get(item.id);
      return from !== undefined && from !== index + 1 ? [{ ...item, from, to: index + 1 }] : [];
    });
    return { type: 'order', moves };
  }
  if (field === 'options' && Array.isArray(after)) {
    const previous = (Array.isArray(before) ? before : []) as Option[];
    const current = after as Option[];
    return { type: 'options', before: previous, after: current, chosenBefore: previous.find((item) => item.chosen)?.label ?? '',
      chosenAfter: current.find((item) => item.chosen)?.label ?? '' };
  }
  if (Array.isArray(before) || Array.isArray(after)) {
    const { added, removed } = listDiff(Array.isArray(before) ? before : [], Array.isArray(after) ? after : []);
    if (!added.length && !removed.length) return { type: 'plain', before: show(before), after: show(after) };
    return { type: 'list', added: added.map(show), removed: removed.map(show) };
  }
  if (typeof before === 'string' && typeof after === 'string' && before && after) {
    return { type: 'text', before, after, pieces: wordDiff(before, after) };
  }
  return { type: 'plain', before: before === null ? '' : show(before), after: show(after) };
}

@Component({
  selector: 'app-change',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details [attr.open]="open() ? '' : null">
      <summary>
        <span class="action" [attr.data-action]="change().action">{{ action() }}</span>
        <span class="what"><strong>{{ kind() }}</strong>{{ change().kind === 'project' || change().kind === 'profile' ? '' : ' · ' + change().label }}</span>
        <span class="meta">{{ time() }}{{ change().user ? (change().action === 'updated' ? ' · Editado por ' : ' · Por ') + change().user : '' }}</span>
        <svg class="chev" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
      </summary>
      @if (change().reverted_at; as revertedAt) {
        <p class="none">{{ change().reverted_by ? 'Revertido por ' + change().reverted_by : 'Revertido' }} · {{ when(revertedAt) }}</p>
      }
      @if (change().object_id != null) { <p class="none">Registro #{{ change().object_id }}</p> }
      @if (fields().length) {
        <dl>
          @for (field of fields(); track field.name) {
            <dt>{{ field.label }}</dt>
            <dd>
              @switch (field.view.type) {
                @case ('text') {
                  @if (field.view.pieces; as pieces) {
                    <p class="diff">@for (piece of pieces; track $index){<span [class]="piece.kind">{{ piece.text }}</span>}</p>
                  } @else {
                    <p class="diff"><span class="removed">{{ field.view.before }}</span></p>
                    <p class="diff"><span class="added">{{ field.view.after }}</span></p>
                  }
                }
                @case ('list') {
                  <ul class="items">
                    @for (item of field.view.added; track $index) { <li class="added">+ {{ item }}</li> }
                    @for (item of field.view.removed; track $index) { <li class="removed">− {{ item }}</li> }
                  </ul>
                }
                @case ('order') {
                  <ul class="items">
                    @for (item of field.view.moves; track item.id) {
                      <li>{{ item.label }} <span class="positions">{{ item.from }} → {{ item.to }}</span></li>
                    }
                  </ul>
                }
                @case ('options') {
                  @if (field.view.chosenBefore !== field.view.chosenAfter && field.view.chosenAfter) {
                    <p><strong>Elegida ahora: {{ field.view.chosenAfter }}</strong></p>
                  }
                  <div class="option-diff">
                    @for (column of [field.view.before, field.view.after]; track $index; let old = $first) {
                      @if (column.length) {
                        <div>
                          <strong>{{ old ? 'Antes' : 'Después' }}</strong>
                          <ol class="options">
                            @for (option of column; track $index) {
                              <li><strong>{{ option.label }}</strong>{{ option.chosen ? ' · Elegida' : '' }}
                                @if (option.points.length) {
                                  <ul>@for (point of option.points; track $index) { <li>{{ point }}</li> }</ul>
                                }
                              </li>
                            }
                          </ol>
                        </div>
                      }
                    }
                  </div>
                }
                @default {
                  <p class="diff">
                    @if (field.view.before) { <span class="removed">{{ field.view.before }}</span> → }
                    <span [class.added]="field.view.before">{{ field.view.after }}</span>
                  </p>
                }
              }
            </dd>
          }
        </dl>
      } @else {
        <p class="none">{{ change().action === 'deleted' ? 'Se borró «' + change().label + '».' : change().action === 'reordered' ? 'Cambió el orden. No se registraron las posiciones.' : 'No hay detalle de campos registrado.' }}</p>
      }
      @if (allowUndo() && change().undoable) {
        <div class="undo">
          @if (confirming()) {
            <span>{{ change().action === 'created' ? 'Se quitará el elemento nuevo.' : 'Se restaurarán los valores anteriores.' }} Este cambio saldrá de Pendientes.</span>
            <button type="button" class="btn small" [disabled]="undoBlocked()" (click)="confirmUndo()">Confirmar reversión</button>
            <button type="button" class="btn link small" (click)="confirming.set(false)">Cancelar</button>
          } @else {
            <button type="button" class="btn small" [disabled]="undoBlocked()" (click)="confirming.set(true)">{{ undoBusy() ? 'Revirtiendo…' : 'Revertir' }}</button>
          }
        </div>
      }
    </details>
  `,
  styles: `
    details{border-bottom:1px solid var(--hair)}
    summary{display:grid;grid-template-columns:92px minmax(0,1fr) auto 16px;gap:12px;align-items:baseline;padding:10px 4px;cursor:pointer;list-style:none;font-size:15px}
    summary::-webkit-details-marker{display:none}
    summary:hover{background:var(--tint)}
    .action{font-size:12px;font-weight:600;letter-spacing:.03em;color:var(--soft)}
    .action[data-action=created]{color:var(--ok)}
    .action[data-action=deleted]{color:var(--danger)}
    .what{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .what strong{font-weight:600}
    .meta{font-size:13px;color:var(--soft);white-space:nowrap}
    .chev{fill:none;stroke:var(--soft);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;align-self:center;transition:transform .15s}
    details[open] > summary .chev{transform:rotate(90deg)}
    @media (prefers-reduced-motion:reduce){.chev{transition:none}}
    dl{display:grid;grid-template-columns:180px minmax(0,1fr);gap:8px 16px;padding:4px 4px 16px 108px;font-size:14px}
    dt{font-weight:600;color:var(--soft)}
    dd{min-width:0}
    .diff{line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
    .diff + .diff{margin-top:4px}
    .added{background:color-mix(in srgb,var(--ok) 16%,transparent);color:var(--ink);text-decoration:none}
    .removed{background:var(--danger-tint);color:var(--danger);text-decoration:line-through;text-decoration-thickness:1px}
    .removed + .added{margin-left:3px}
    .items{list-style:none;display:grid;gap:2px}
    .items li{padding:1px 4px;width:fit-content}
    .positions{display:inline-block;margin-left:6px;font-variant-numeric:tabular-nums;color:var(--soft)}
    .option-diff{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:12px;overflow-wrap:anywhere}
    .options{padding-left:18px;margin:4px 0 0}
    .options ul{padding-left:18px}
    .none{padding:0 4px 14px 108px;font-size:14px;color:var(--soft)}
    .undo{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0 4px 14px 108px;font-size:14px}
    @media (max-width:760px){
      summary{grid-template-columns:1fr auto 16px;gap:2px 10px}
      .what{grid-column:1 / -1;order:-1;white-space:normal}
      dl{grid-template-columns:1fr;padding-left:4px}
      dd{margin-bottom:6px}
      .none,.undo{padding-left:4px}
      .meta{white-space:normal;overflow-wrap:anywhere}
    }
  `,
})
export class ChangeItem {
  readonly change = input.required<Change>();
  readonly open = input(false);
  readonly allowUndo = input(false);
  readonly undoBusy = input(false);
  readonly undoBlocked = input(false);
  readonly undoRequested = output<void>();
  protected readonly confirming = signal(false);
  protected readonly when = when;

  protected confirmUndo() {
    if (this.undoBlocked()) return;
    this.confirming.set(false);
    this.undoRequested.emit();
  }

  protected readonly action = computed(() => ACTIONS[this.change().action]);
  protected readonly kind = computed(() => KINDS[this.change().kind] ?? this.change().kind);
  protected readonly time = computed(() =>
    new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
      new Date(this.change().created_at),
    ),
  );
  protected readonly fields = computed(() =>
    Object.entries(this.change().fields).map(([name, values]) => ({
      name,
      label: this.change().kind === 'experience' && name === 'role' ? 'Cargo' : (FIELDS[name] ?? name),
      view: view(name, values),
    })),
  );
}
