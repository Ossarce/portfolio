import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Api, Changes } from './core/api';
import { Publishing } from './publishing';

const publishUrl = '/api/admin/publish/';
const pendingUrl = `${publishUrl}?pending_only=1`;

describe('Publishing', () => {
  let publishing: Publishing;
  let changes: Changes;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    publishing = TestBed.inject(Publishing);
    changes = TestBed.inject(Changes);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function respondPending(pending: boolean) {
    const request = await vi.waitFor(() => http.expectOne(pendingUrl));
    request.flush({ pending });
  }

  it('no envía solicitudes cuando no hay cambios', async () => {
    const request = publishing.publish();
    http.expectNone(publishUrl);
    await request;
  });

  it('ignora un doble clic y mantiene bloqueado hasta actualizar los pendientes', async () => {
    changes.set(true);
    const first = publishing.publish();
    const second = publishing.publish();

    http.expectOne(publishUrl).flush({}, { status: 201, statusText: 'Created' });
    const pending = await vi.waitFor(() => http.expectOne(pendingUrl));
    expect(publishing.state()).toBe('sending');
    await publishing.publish();
    http.expectNone(publishUrl);
    pending.flush({ pending: false });
    await Promise.all([first, second]);

    expect(changes.pending()).toBe(false);
    await publishing.publish();
    http.expectNone(publishUrl);
  });

  it('conserva los cambios guardados durante el envío', async () => {
    changes.set(true);
    const request = publishing.publish();
    http.expectOne(publishUrl).flush({}, { status: 201, statusText: 'Created' });
    await respondPending(true);
    await request;
    expect(changes.pending()).toBe(true);
  });

  it('reintenta aunque no haya pendientes e ignora un doble clic', async () => {
    const first = publishing.retry(7);
    const second = publishing.retry(7);
    const request = http.expectOne(publishUrl);
    expect(request.request.body).toEqual({ retry: 7 });
    request.flush({}, { status: 201, statusText: 'Created' });
    await respondPending(false);
    await Promise.all([first, second]);
    expect(publishing.state()).toBe('sent');
  });

  it('no anuncia una publicación si otra pestaña ya envió los cambios', async () => {
    changes.set(true);
    const request = publishing.publish();
    http.expectOne(publishUrl).flush(null, { status: 204, statusText: 'No Content' });
    await respondPending(false);
    await request;
    expect(publishing.message()).toBe('No hay cambios pendientes de publicar.');
    expect(changes.pending()).toBe(false);
  });

  it('no habilita publicar después de guardar un formulario sin cambios', async () => {
    const request = TestBed.inject(Api).patch('admin/projects/1/', {});
    http.expectOne('/api/admin/projects/1/').flush({});
    await respondPending(false);
    await request;
    expect(changes.pending()).toBe(false);
  });
});
