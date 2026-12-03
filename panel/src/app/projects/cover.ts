import { ChangeDetectionStrategy, Component, ElementRef, OnInit, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorsOf, formError } from '../core/api';
import { Project } from '../core/models';
import { Confirm } from '../core/ui';

@Component({
  selector: 'app-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Confirm],
  template: `
    <section class="block" id="portada" aria-labelledby="portada-t">
      <div class="block-head">
        <h2 id="portada-t">Portada</h2>
        <p>La imagen de la lista de proyectos. Si no hay galería, también encabeza la hoja.</p>
      </div>
      <div class="cover">
        <div class="frame">
          @if (project().cover; as src) {
            <img [src]="src" [alt]="project().cover_alt" />
          } @else {
            <span>Sin portada</span>
          }
        </div>
        <form class="sheet" (ngSubmit)="save()">
          <label class="field">
            <span>{{ project().cover ? 'Reemplazar imagen' : 'Imagen' }}</span>
            <input #file type="file" accept="image/*" (change)="file$.set(file.files?.[0] ?? null)" />
            <span class="hint">JPG, PNG o WebP de hasta 10 MB. Se convierte a WebP de 1440 px de ancho.</span>
          </label>
          <label class="field">
            <span>Texto alternativo</span>
            <input name="cover_alt" [(ngModel)]="alt" maxlength="200" placeholder="Qué muestra la imagen" />
            <span class="hint">Describe lo que se ve, para quien no puede verlo.</span>
          </label>
          @if (error()) { <p class="form-error" role="alert">{{ error() }}</p> }
          <div class="form-actions">
            <button class="btn primary" [disabled]="saving() || (!file$() && alt === project().cover_alt)" [attr.aria-busy]="saving()">
              {{ saving() ? 'Subiendo…' : 'Guardar portada' }}
            </button>
            @if (project().cover) {
              <app-confirm label="Quitar portada" question="¿Quitar la portada?" (confirmed)="clear()" />
            }
          </div>
        </form>
      </div>
    </section>
  `,
  styles: `
    .cover{display:grid;grid-template-columns:280px minmax(0,1fr);gap:24px;align-items:start}
    .frame{aspect-ratio:3/2;border:1px solid var(--hair);border-radius:3px;overflow:hidden;background:var(--surface);display:grid;place-items:center;font-size:14px;color:var(--soft)}
    .frame img{width:100%;height:100%;object-fit:cover;display:block}
    @media (max-width:760px){.cover{grid-template-columns:1fr}}
  `,
})
export class Cover implements OnInit {
  private api = inject(Api);
  private fileInput = viewChild.required<ElementRef<HTMLInputElement>>('file');
  readonly project = input.required<Project>();
  readonly changed = output<Project>();
  protected readonly file$ = signal<File | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected alt = '';

  ngOnInit() {
    this.alt = this.project().cover_alt;
  }

  async save() {
    const body = new FormData();
    const file = this.file$();
    if (file) body.append('cover', file);
    body.append('cover_alt', this.alt);
    await this.send(body);
  }

  async clear() {
    await this.send({ cover: null });
  }

  private async send(body: FormData | object) {
    this.saving.set(true);
    this.error.set(null);
    try {
      const project = await this.api.patch<Project>(`admin/projects/${this.project().id}/`, body);
      this.file$.set(null);
      this.fileInput().nativeElement.value = '';
      this.changed.emit(project);
    } catch (error) {
      const errors = errorsOf(error);
      this.error.set(errors['cover']?.join(' ') ?? formError(errors) ?? 'No se pudo guardar la portada.');
    } finally {
      this.saving.set(false);
    }
  }
}
