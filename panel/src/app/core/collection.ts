import { signal } from '@angular/core';
import { Api, Errors, errorsOf, formError } from './api';

type Params = Record<string, string | number>;

export class Collection<T extends { id: number }, D extends object = Partial<T>> {
  readonly items = signal<T[]>([]);
  readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  readonly editing = signal<number | 'new' | null>(null);
  readonly saving = signal(false);
  readonly errors = signal<Errors>({});
  readonly listError = signal<string | null>(null);
  draft = {} as D;

  constructor(
    private api: Api,
    private path: string,
    private options: {
      params?: Params;
      blank: () => D;
      toDraft?: (item: T) => D;
      toPayload?: (draft: D) => unknown;
    },
  ) {}

  async load() {
    this.status.set('loading');
    try {
      this.items.set(await this.api.get<T[]>(`admin/${this.path}/`, this.options.params));
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }

  edit(item: T | null) {
    this.draft = item ? (this.options.toDraft?.(item) ?? (structuredClone(item) as unknown as D)) : this.options.blank();
    this.errors.set({});
    this.editing.set(item ? item.id : 'new');
  }

  cancel() {
    this.editing.set(null);
  }

  error(field: string) {
    return this.errors()[field]?.join(' ') ?? null;
  }

  formError() {
    return formError(this.errors());
  }

  async save() {
    const id = this.editing();
    if (id === null) return;
    const payload = this.options.toPayload?.(this.draft) ?? this.draft;
    this.saving.set(true);
    try {
      if (id === 'new') {
        const created = await this.api.post<T>(`admin/${this.path}/`, { ...this.options.params, ...payload });
        this.items.update((items) => [...items, created]);
      } else {
        const updated = await this.api.patch<T>(`admin/${this.path}/${id}/`, payload);
        this.items.update((items) => items.map((item) => (item.id === id ? updated : item)));
      }
      this.editing.set(null);
    } catch (error) {
      this.errors.set(errorsOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  async remove(item: T) {
    this.listError.set(null);
    try {
      await this.api.delete(`admin/${this.path}/${item.id}/`);
      this.items.update((items) => items.filter((other) => other.id !== item.id));
      if (this.editing() === item.id) this.editing.set(null);
    } catch (error) {
      this.listError.set(formError(errorsOf(error)) ?? 'No se pudo borrar.');
    }
  }

  async move(item: T, delta: -1 | 1) {
    const items = [...this.items()];
    const from = items.indexOf(item);
    const to = from + delta;
    if (to < 0 || to >= items.length) return;
    [items[from], items[to]] = [items[to], items[from]];
    this.items.set(items);
    this.listError.set(null);
    try {
      await this.api.post(`admin/${this.path}/reorder/`, { ids: items.map((other) => other.id) });
    } catch {
      this.listError.set('No se pudo guardar el nuevo orden. Se recargó la lista.');
      await this.load();
    }
  }
}
