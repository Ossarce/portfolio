import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Api } from './api';

export interface User {
  username: string;
  name: string;
}

interface Session {
  authenticated: boolean;
  user?: User;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(Api);
  readonly user = signal<User | null>(null);
  private checked: Promise<void> | null = null;

  check() {
    this.checked ??= this.api
      .get<Session>('auth/session/')
      .then((session) => this.user.set(session.user ?? null))
      .catch(() => {
        this.user.set(null);
        this.checked = null;
      });
    return this.checked;
  }

  async login(username: string, password: string) {
    const session = await this.api.post<Session>('auth/login/', { username, password });
    this.user.set(session.user ?? null);
  }

  async logout() {
    await this.api.post('auth/logout/');
    this.user.set(null);
    this.checked = null;
  }
}

// inject() antes del await: después ya no hay contexto de inyección.
export const signedIn: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.check();
  return auth.user() ? true : router.createUrlTree(['/entrar']);
};

export const signedOut: CanActivateFn = async (route) => {
  const auth = inject(Auth);
  const router = inject(Router);
  if (route.queryParamMap.has('vencida')) auth.user.set(null);
  else await auth.check();
  return auth.user() ? router.createUrlTree(['/']) : true;
};
