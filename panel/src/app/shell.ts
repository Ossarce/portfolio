import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Api, Changes } from './core/api';
import { PublishHistory } from './core/models';
import { Auth } from './core/auth';
import { Icon } from './core/ui';
import { Publishing } from './publishing';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  template: `
    <a class="skip" href="#contenido">Saltar al contenido</a>
    <header class="head">
      <div class="wrap bar">
        <a class="mast" routerLink="/">ESTEBAN<small>Panel</small></a>
        <nav aria-label="Secciones del panel">
          <a routerLink="/proyectos" routerLinkActive="active" ariaCurrentWhenActive="page">Proyectos</a>
          <a routerLink="/perfil" routerLinkActive="active" ariaCurrentWhenActive="page">Perfil</a>
          <a routerLink="/experiencia" routerLinkActive="active" ariaCurrentWhenActive="page">Experiencia</a>
          <a routerLink="/publicaciones" routerLinkActive="active" ariaCurrentWhenActive="page">Publicaciones</a>
        </nav>
        <div class="side">
          <a class="btn link" href="/" target="_blank" rel="noopener">Ver sitio <app-icon name="external" /></a>
          <button type="button" class="btn primary" (click)="publishing.publish()" [disabled]="publishing.state() === 'sending'" [attr.aria-busy]="publishing.state() === 'sending'">
            @if (changes.pending()) {
              <span class="dot" aria-hidden="true"></span>
            }
            {{ publishing.state() === 'sending' ? 'Publicando…' : 'Publicar' }}
            @if (changes.pending()) {
              <span class="sr">: hay cambios sin publicar</span>
            }
          </button>
          <button type="button" class="btn link" (click)="logout()">Salir</button>
        </div>
      </div>
    </header>
    <div class="notice" [class.error]="publishing.state() === 'error'" role="status" aria-live="polite">
      @if (publishing.message()) {
        <div class="wrap notice-in">
          <span>{{ publishing.message() }}</span>
          <button type="button" class="btn link small" (click)="publishing.dismiss()">Cerrar</button>
        </div>
      }
    </div>
    <main id="contenido" class="wrap" tabindex="-1">
      <router-outlet />
    </main>
  `,
  styles: `
    .skip{position:absolute;left:16px;top:-48px;background:var(--ink);color:var(--paper);padding:8px 12px;z-index:10}
    .skip:focus{top:8px}
    .head{position:sticky;top:0;z-index:5;background:var(--paper);border-bottom:1px solid var(--hair)}
    .bar{display:flex;align-items:center;gap:28px;min-height:60px}
    .mast{font-stretch:110%;font-weight:700;font-size:17px;letter-spacing:.02em;text-decoration:none;white-space:nowrap}
    .mast small{font-weight:400;font-size:14px;color:var(--soft);margin-left:8px}
    nav{display:flex;gap:4px;font-size:15px}
    nav a{text-decoration:none;padding:6px 10px;border-radius:3px;color:var(--soft)}
    nav a:hover{color:var(--ink);background:var(--tint)}
    nav a.active{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--accent);border-radius:3px 3px 0 0}
    .side{display:flex;align-items:center;gap:8px;margin-left:auto}
    .dot{width:8px;height:8px;border-radius:50%;background:currentColor}
    .notice-in{display:flex;justify-content:space-between;align-items:center;gap:16px;padding-top:10px;padding-bottom:10px;font-size:15px}
    .notice:not(:empty){background:var(--tint);border-bottom:1px solid var(--hair)}
    .notice.error:not(:empty){background:var(--danger-tint);color:var(--danger)}
    main{padding-bottom:80px}
    main:focus{outline:none}
    @media (max-width:900px){
      .bar{flex-wrap:wrap;gap:4px 12px;padding-top:10px;padding-bottom:6px}
      nav{order:3;width:100%;overflow-x:auto;margin:0 -10px}
      .side .link:first-child{display:none}
    }
  `,
})
export class Shell {
  private auth = inject(Auth);
  private router = inject(Router);
  protected readonly changes = inject(Changes);
  protected readonly publishing = inject(Publishing);

  constructor() {
    inject(Api)
      .get<PublishHistory>('admin/publish/')
      .then((history) => this.changes.set(history.pending.length > 0))
      .catch(() => undefined);
  }

  async logout() {
    await this.auth.logout().catch(() => this.auth.user.set(null));
    this.router.navigate(['/entrar']);
  }
}
