import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';
import { Change, PublishEvent } from './core/models';
import Publish from './publish';

const created_at = '2026-12-03T15:00:00Z';
const change = (id: number, overrides: Partial<Change> = {}): Change => ({
  id, user: 'editor', created_at, action: 'updated', kind: 'section', label: 'El problema',
  project_id: 1, project_title: 'Puqis', fields: { body: ['Texto previo', 'Texto nuevo'] }, ...overrides,
});

async function render(pending: Change[], changes: Change[], reverted: Change[] = []) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ built_at: '2026-12-03T15:01:00Z' }) }));
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(Publish);
  const event: PublishEvent = { id: 1, user: 'publicador', created_at, ok: true, detail: '', changes };
  TestBed.inject(HttpTestingController).expectOne('/api/admin/publish/').flush({ configured: true, pending, events: [event], reverted });
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

afterEach(() => vi.unstubAllGlobals());

it('agrupa los cambios de un lote por proyecto y distingue quién editó de quién publicó', async () => {
  const changes = [change(4), change(3, { project_title: 'Nombre anterior' }), change(2, { project_id: 2, project_title: 'Curvia' }), change(1, { kind: 'profile', project_id: null, project_title: '', label: 'Perfil' })];
  const page = await render(changes, changes);
  const pending = page.querySelector('[aria-labelledby="pendiente-t"]')!;
  const event = page.querySelector('[aria-labelledby="historial-t"] details')!;
  expect(event.querySelector('summary')?.textContent).toContain('Puqis: 2');
  expect(event.querySelector('summary')?.textContent).toContain('Curvia: 1');
  expect(event.querySelector('summary')?.textContent).toContain('Perfil: 1');
  expect(event.querySelector('summary')?.textContent).toContain('Publicado por publicador');
  for (const list of [event, pending]) {
    expect(Array.from(list.querySelectorAll('h3'), (h) => h.textContent?.trim())).toEqual(['Puqis', 'Curvia', 'Perfil']);
    expect(list.querySelector('app-change summary')?.textContent).toContain('Editado por editor');
    expect(list.querySelector('app-change')?.textContent).toContain('Contenido');
  }
});

it('mantiene separados dos proyectos con el mismo nombre', async () => {
  const page = await render([], [change(2), change(1, { project_id: 2 })]);
  const summary = page.querySelector('[aria-labelledby="historial-t"] summary')!;
  expect(summary.textContent).toContain('Puqis (#1): 1');
  expect(summary.textContent).toContain('Puqis (#2): 1');
});

it('ofrece revertir solo en pendientes elegibles y muestra la traza de los revertidos', async () => {
  const eligible = change(3, { undoable: true });
  const page = await render([eligible], [change(1)], [change(2, { reverted_at: created_at, reverted_by: 'revisor' })]);
  const buttons = Array.from(page.querySelectorAll('button')).filter((b) => b.textContent?.trim() === 'Revertir');
  expect(buttons).toHaveLength(1);
  expect(buttons[0].closest('[aria-labelledby]')?.getAttribute('aria-labelledby')).toBe('pendiente-t');
  const closed = page.querySelector('[aria-labelledby="revertidos-t"]')!;
  expect(closed.textContent).toContain('Revertido por revisor');
  expect(closed.textContent).toContain('Puqis');
});

it('muestra posiciones y puntos de las opciones sin presentar objetos crudos', async () => {
  const page = await render([
    change(4, { action: 'reordered', fields: { order: [[{ id: 1, label: 'Carnet' }, { id: 2, label: 'Portada' }], [{ id: 2, label: 'Portada' }, { id: 1, label: 'Carnet' }]] } }),
    change(3, { kind: 'decision', fields: { options: [[{ label: 'Local', chosen: false, points: ['Antes'] }], [{ label: 'Local', chosen: true, points: ['Después'] }]] } }),
  ], []);
  const text = page.querySelector('[aria-labelledby="pendiente-t"]')!.textContent!;
  expect(text).toMatch(/Carnet\s*1 → 2/);
  expect(text).toContain('Elegida ahora: Local');
  expect(text).toContain('Después');
  expect(text).not.toContain('"id"');
});

it('muestra cambios al reordenar destacados sin agregar ni quitar textos', async () => {
  const page = await render([change(1, { fields: { highlights: [['Uno', 'Dos'], ['Dos', 'Uno']] } })], []);
  const detail = page.querySelector('[aria-labelledby="pendiente-t"] dd')!;
  expect(detail.querySelector('.removed')?.textContent).toBe('Uno · Dos');
  expect(detail.querySelector('.added')?.textContent).toBe('Dos · Uno');
});
