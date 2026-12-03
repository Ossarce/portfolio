import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth, signedIn } from './auth';
import { Changes } from './api';

describe('Auth', () => {
  let auth: Auth;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(Auth);
    http = TestBed.inject(HttpTestingController);
  });

  it('consulta la sesión una sola vez', async () => {
    const first = auth.check();
    const second = auth.check();
    http.expectOne('/api/auth/session/').flush({ authenticated: true, user: { username: 'esteban', name: 'Esteban' } });
    await Promise.all([first, second]);
    expect(auth.user()?.username).toBe('esteban');
  });

  it('entrar no marca cambios sin publicar', async () => {
    const login = auth.login('esteban', 'clave');
    http.expectOne('/api/auth/login/').flush({ authenticated: true, user: { username: 'esteban', name: 'Esteban' } });
    await login;
    expect(TestBed.inject(Changes).pending()).toBe(false);
  });
});

describe('guards', () => {
  it('signedIn redirige a entrar sin sesión', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const http = TestBed.inject(HttpTestingController);
    const result = TestBed.runInInjectionContext(() => signedIn({} as never, {} as never)) as Promise<unknown>;
    http.expectOne('/api/auth/session/').flush({ authenticated: false });
    expect(String(await result)).toBe('/entrar');
  });
});
