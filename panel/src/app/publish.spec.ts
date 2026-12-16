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

describe('publicaciones que no llegan', () => {
  const sent = (id: number, minutesAfterBuild: number, overrides: Partial<PublishEvent> = {}): PublishEvent => ({
    id, user: 'editor', ok: true, detail: '', changes: [],
    created_at: new Date(Date.parse('2026-12-03T15:01:00Z') + minutesAfterBuild * 60_000).toISOString(), ...overrides,
  });

  async function renderEvents(events: PublishEvent[], minutesAfterBuild: number) {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-03T15:01:00Z') + minutesAfterBuild * 60_000 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ built_at: '2026-12-03T15:01:00Z' }) }));
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(Publish);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/admin/publish/').flush({ configured: true, pending: [], events, reverted: [] });
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const retries = () => Array.from(page.querySelectorAll('button')).filter((b) => b.textContent?.trim() === 'Reintentar');
    return { page, http, retries, fixture };
  }

  afterEach(() => vi.useRealTimers());

  it('espera la compilación antes de ofrecer el reintento', async () => {
    const { page, retries } = await renderEvents([sent(2, 1)], 3);
    expect(page.querySelector('.state')?.textContent).toBe('Compilando…');
    expect(retries()).toHaveLength(0);
  });

  it('ofrece reintentar solo la última publicación enviada', async () => {
    const { page, http, retries } = await renderEvents([sent(4, 3, { ok: false, detail: 'GitHub respondió 500.' }), sent(3, 2), sent(2, 1)], 10);
    expect(Array.from(page.querySelectorAll('.state'), (s) => s.textContent)).toEqual(['No se envió', 'No llegó al sitio', 'Incluida en la siguiente']);
    expect(retries()).toHaveLength(1);
    retries()[0].click();
    const request = await vi.waitFor(() => http.expectOne({ method: 'POST', url: '/api/admin/publish/' }));
    expect(request.request.body).toEqual({ retry: 3 });
  });

  it('no reenvía si el sitio se compiló mientras tanto', async () => {
    const { page, http, retries, fixture } = await renderEvents([sent(2, 1)], 10);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ built_at: '2026-12-03T15:07:00Z' }) }));
    retries()[0].click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(page.querySelector('.state')?.textContent).toBe('En el sitio');
    });
    http.expectNone({ method: 'POST', url: '/api/admin/publish/' });
    expect(retries()).toHaveLength(0);
  });
});
