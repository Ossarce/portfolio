import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { errorsOf, formError } from './core/api';
import { Auth } from './core/auth';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <main class="login">
      <p class="mast">ESTEBAN<small>Panel</small></p>
      <h1>Entrar</h1>
      @if (vencida() && !error()) {
        <p class="form-error" role="status">Tu sesión expiró. Vuelve a entrar para seguir editando.</p>
      }
      <form class="sheet" (ngSubmit)="submit()">
        <label class="field">
          <span>Usuario</span>
          <input name="username" [(ngModel)]="username" autocomplete="username" required autofocus />
        </label>
        <label class="field">
          <span>Contraseña</span>
          <input name="password" type="password" [(ngModel)]="password" autocomplete="current-password" required />
        </label>
        @if (error()) {
          <p class="form-error" role="alert">{{ error() }}</p>
        }
        <button class="btn primary" [disabled]="sending() || !username || !password" [attr.aria-busy]="sending()">
          {{ sending() ? 'Entrando…' : 'Entrar' }}
        </button>
      </form>
      <a class="back" href="/">Volver al sitio</a>
    </main>
  `,
  styles: `
    .login{max-width:360px;margin:12vh auto 40px;padding:0 20px}
    .mast{font-stretch:110%;font-weight:700;font-size:17px;letter-spacing:.02em}
    .mast small{font-weight:400;font-size:14px;color:var(--soft);margin-left:8px}
    h1{font-stretch:85%;font-weight:800;font-size:32px;border-bottom:3px solid var(--ink);padding:24px 0 10px;margin-bottom:24px}
    .form-error[role=status]{margin-bottom:18px}
    .btn{justify-content:center}
    .back{display:inline-block;margin-top:24px;font-size:14px;color:var(--soft)}
  `,
})
export default class Login {
  private auth = inject(Auth);
  private router = inject(Router);
  readonly vencida = input<string>();
  protected username = '';
  protected password = '';
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);

  async submit() {
    this.sending.set(true);
    this.error.set(null);
    try {
      await this.auth.login(this.username, this.password);
      this.router.navigate(['/']);
    } catch (error) {
      const errors = errorsOf(error);
      this.error.set(
        'username' in errors || 'password' in errors ? 'Escribe tu usuario y contraseña.' : (formError(errors) ?? 'No se pudo entrar.'),
      );
    } finally {
      this.sending.set(false);
    }
  }
}
