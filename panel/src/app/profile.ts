import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TextEditor } from './core/text-editor';
import { Api, Errors, errorsOf, formError } from './core/api';
import { Profile as ProfileData } from './core/models';

@Component({
  selector: 'app-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TextEditor],
  template: `
    <header class="page-head">
      <h1>Perfil</h1>
      <p class="meta">Encabeza la portada del sitio y llena el pie de contacto.</p>
    </header>
    @switch (status()) {
      @case ('loading') { <div class="skeleton"><span></span><span></span><span></span></div> }
      @case ('error') { <p class="form-error" role="alert">No se pudo cargar el perfil. <button type="button" class="btn small" (click)="load()">Reintentar</button></p> }
      @default {
        <form class="sheet" (ngSubmit)="save()" (input)="saved.set(false)" (change)="saved.set(false)">
          <div class="grid-2">
            <label class="field">
              <span>Nombre</span>
              <input name="name" [(ngModel)]="draft.name" maxlength="80" required [attr.aria-invalid]="!!error('name')" />
              @if (error('name')) { <span class="err">{{ error('name') }}</span> }
            </label>
            <label class="field">
              <span>Rol</span>
              <input name="role" [(ngModel)]="draft.role" maxlength="80" required placeholder="Software engineer" [attr.aria-invalid]="!!error('role')" />
              @if (error('role')) { <span class="err">{{ error('role') }}</span> }
            </label>
          </div>
          <label class="field">
            <span>Titular <em>· {{ draft.headline.length }}/160</em></span>
            <input name="headline" [(ngModel)]="draft.headline" maxlength="160" required [attr.aria-invalid]="!!error('headline')" />
            <span class="hint">La frase grande de la portada.</span>
            @if (error('headline')) { <span class="err">{{ error('headline') }}</span> }
          </label>
          <label class="field">
            <span>Bajada</span>
            <textarea name="intro" [(ngModel)]="draft.intro" rows="4" required [attr.aria-invalid]="!!error('intro')"></textarea>
            <span class="hint">También es la descripción que muestran Google y LinkedIn al compartir el sitio.</span>
            @if (error('intro')) { <span class="err">{{ error('intro') }}</span> }
          </label>
          <div class="field">
            <span>Sobre mí <em>· opcional; si está vacío, la sección no aparece</em></span>
            <app-text-editor [(value)]="draft.about" label="Sobre mí" [rows]="10" [invalid]="!!error('about')" />
            @if (error('about')) { <span class="err">{{ error('about') }}</span> }
          </div>
          <div class="grid-2">
            <label class="field">
              <span>Ubicación <em>· opcional</em></span>
              <input name="location" [(ngModel)]="draft.location" maxlength="80" placeholder="Santiago, Chile" />
            </label>
            <label class="field">
              <span>Correo de contacto <em>· opcional</em></span>
              <input name="email" type="email" [(ngModel)]="draft.email" [attr.aria-invalid]="!!error('email')" />
              @if (error('email')) { <span class="err">{{ error('email') }}</span> }
            </label>
            <label class="field">
              <span>GitHub <em>· opcional</em></span>
              <input name="github_url" type="url" [(ngModel)]="draft.github_url" placeholder="https://github.com/…" [attr.aria-invalid]="!!error('github_url')" />
              @if (error('github_url')) { <span class="err">{{ error('github_url') }}</span> }
            </label>
            <label class="field">
              <span>LinkedIn <em>· opcional</em></span>
              <input name="linkedin_url" type="url" [(ngModel)]="draft.linkedin_url" placeholder="https://linkedin.com/in/…" [attr.aria-invalid]="!!error('linkedin_url')" />
              @if (error('linkedin_url')) { <span class="err">{{ error('linkedin_url') }}</span> }
            </label>
          </div>
          <label class="check">
            <input name="open_to_freelance" type="checkbox" [(ngModel)]="draft.open_to_freelance" />
            Disponible para proyectos freelance
          </label>
          @if (formError()) { <p class="form-error" role="alert">{{ formError() }}</p> }
          <div class="form-actions">
            <button class="btn primary" [disabled]="saving()" [attr.aria-busy]="saving()">{{ saving() ? 'Guardando…' : 'Guardar perfil' }}</button>
            <span class="saved" role="status">{{ saved() ? 'Guardado. Publica para verlo en el sitio.' : '' }}</span>
          </div>
        </form>
      }
    }
  `,
})
export default class Profile {
  private api = inject(Api);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly errors = signal<Errors>({});
  protected draft = {} as ProfileData;

  constructor() {
    this.load();
  }

  async load() {
    this.status.set('loading');
    try {
      this.draft = await this.api.get<ProfileData>('admin/profile/');
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }

  protected error(field: string) {
    return this.errors()[field]?.join(' ') ?? null;
  }

  protected formError() {
    return formError(this.errors());
  }

  async save() {
    this.saving.set(true);
    this.errors.set({});
    try {
      this.draft = await this.api.put<ProfileData>('admin/profile/', this.draft);
      this.saved.set(true);
    } catch (error) {
      this.errors.set(errorsOf(error));
    } finally {
      this.saving.set(false);
    }
  }
}
