import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';

export type Errors = Record<string, string[]>;
type Params = Record<string, string | number>;

function messages(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(messages);
  if (value && typeof value === 'object') return Object.values(value).flatMap(messages);
  return [];
}

export function errorsOf(error: unknown): Errors {
  if (!(error instanceof HttpErrorResponse)) return { detail: ['Algo falló inesperadamente. Recarga la página.'] };
  if (error.status === 0) return { detail: ['No hay conexión con el servidor. Revisa tu red y vuelve a intentar.'] };
  if (error.status === 429 && String(error.error?.detail ?? '').includes('throttled')) {
    return { detail: ['Demasiados intentos seguidos. Espera un minuto y vuelve a intentar.'] };
  }
  if (error.error && typeof error.error === 'object') {
    return Object.fromEntries(Object.entries(error.error).map(([field, value]) => [field, messages(value)]));
  }
  return { detail: [`El servidor respondió ${error.status}. Vuelve a intentar en un momento.`] };
}

export function formError(errors: Errors): string | null {
  return [...(errors['detail'] ?? []), ...(errors['non_field_errors'] ?? [])].join(' ') || null;
}

/** Cambios guardados que el sitio estático todavía no muestra. */
@Injectable({ providedIn: 'root' })
export class Changes {
  readonly pending = signal(localStorage.getItem('panel.pending') === '1');

  mark() {
    this.pending.set(true);
    localStorage.setItem('panel.pending', '1');
  }

  clear() {
    this.pending.set(false);
    localStorage.removeItem('panel.pending');
  }
}

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private changes = inject(Changes);

  get<T>(path: string, params?: Params) {
    return firstValueFrom(this.http.get<T>(`/api/${path}`, { params }));
  }

  post<T>(path: string, body: unknown = {}) {
    return this.write(firstValueFrom(this.http.post<T>(`/api/${path}`, body)), path);
  }

  patch<T>(path: string, body: unknown) {
    return this.write(firstValueFrom(this.http.patch<T>(`/api/${path}`, body)), path);
  }

  put<T>(path: string, body: unknown) {
    return this.write(firstValueFrom(this.http.put<T>(`/api/${path}`, body)), path);
  }

  delete(path: string) {
    return this.write(firstValueFrom(this.http.delete<void>(`/api/${path}`)), path);
  }

  private async write<T>(request: Promise<T>, path: string) {
    const result = await request;
    if (path.startsWith('admin/') && !path.startsWith('admin/publish/')) this.changes.mark();
    return result;
  }
}

export const sessionExpired: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 403 && request.url.startsWith('/api/admin/')) {
        router.navigate(['/entrar'], { queryParams: { vencida: 1 } });
      }
      return throwError(() => error);
    }),
  );
};
