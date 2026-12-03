import { ChangeDetectionStrategy, Component, ElementRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorsOf, formError } from '../core/api';
import { Collection } from '../core/collection';
import { ProjectImage } from '../core/models';
import { Confirm, Icon } from '../core/ui';

@Component({
  selector: 'app-gallery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Confirm, Icon],
  template: `
    <section class="block" id="galeria" aria-labelledby="galeria-t">
      <div class="block-head">
        <h2 id="galeria-t">Galería</h2>
        <p>El carrusel de la hoja, en este orden. La primera también se amplía desde la portada del sitio.</p>
      </div>

      @switch (images.status()) {
        @case ('loading') { <div class="skeleton"><span></span><span></span></div> }
        @case ('error') {
          <p class="form-error" role="alert">No se pudo cargar la galería. <button type="button" class="btn small" (click)="images.load()">Reintentar</button></p>
        }
        @default {
          @if (images.items().length) {
            <ol class="list">
              @for (image of images.items(); track image.id; let first = $first, last = $last, i = $index) {
                <li>
                  <div class="shot">
                    <span class="order">
                      <button type="button" class="icon-btn" [disabled]="first" (click)="images.move(image, -1)" [attr.aria-label]="'Subir imagen ' + (i + 1)"><app-icon name="up" /></button>
                      <button type="button" class="icon-btn" [disabled]="last" (click)="images.move(image, 1)" [attr.aria-label]="'Bajar imagen ' + (i + 1)"><app-icon name="down" /></button>
                    </span>
                    <img [src]="image.url" [alt]="image.alt" [width]="image.width" [height]="image.height" loading="lazy" />
                    @if (images.editing() === image.id) {
                      <form class="sheet" (ngSubmit)="images.save()">
                        <label class="field">
                          <span>Texto alternativo</span>
                          <input name="alt" [(ngModel)]="images.draft.alt" maxlength="200" required [attr.aria-invalid]="!!images.error('alt')" />
                          @if (images.error('alt')) { <span class="err">{{ images.error('alt') }}</span> }
                        </label>
                        <label class="field">
                          <span>Leyenda <em>· opcional; si falta, se usa el texto alternativo</em></span>
                          <input name="caption" [(ngModel)]="images.draft.caption" maxlength="200" />
                        </label>
                        @if (images.formError()) { <p class="form-error" role="alert">{{ images.formError() }}</p> }
                        <div class="form-actions">
                          <button class="btn primary small" [disabled]="images.saving()">{{ images.saving() ? 'Guardando…' : 'Guardar' }}</button>
                          <button type="button" class="btn link small" (click)="images.cancel()">Cancelar</button>
                        </div>
                      </form>
                    } @else {
                      <div class="text">
                        <strong>{{ image.caption || image.alt }}</strong>
                        @if (image.caption) { <span>Alt: {{ image.alt }}</span> }
                        <span>{{ image.width }} × {{ image.height }}</span>
                      </div>
                      <div class="row-tools">
                        <button type="button" class="btn small" (click)="images.edit(image)">Editar textos</button>
                        <app-confirm [label]="'Borrar imagen ' + (i + 1)" question="¿Borrar esta imagen?" (confirmed)="images.remove(image)" />
                      </div>
                    }
                  </div>
                </li>
              }
            </ol>
            @if (images.listError()) { <p class="form-error" role="alert">{{ images.listError() }}</p> }
          } @else {
            <div class="empty"><strong>Sin galería.</strong> La hoja muestra la portada en su lugar. Sube capturas abajo para tener carrusel.</div>
          }

          <form class="sheet upload" (ngSubmit)="upload()">
            <h3>Agregar imagen</h3>
            <div class="grid-2">
              <label class="field">
                <span>Imagen</span>
                <input #file type="file" accept="image/*" required (change)="file$.set(file.files?.[0] ?? null)" />
                <span class="hint">Hasta 10 MB. Se convierte a WebP de 1440 px de ancho.</span>
              </label>
              <label class="field">
                <span>Texto alternativo</span>
                <input name="alt" [(ngModel)]="alt" maxlength="200" required placeholder="Qué muestra la captura" />
              </label>
            </div>
            <label class="field">
              <span>Leyenda <em>· opcional</em></span>
              <input name="caption" [(ngModel)]="caption" maxlength="200" />
            </label>
            @if (uploadError()) { <p class="form-error" role="alert">{{ uploadError() }}</p> }
            <div class="form-actions">
              <button class="btn primary" [disabled]="uploading() || !file$() || !alt.trim()" [attr.aria-busy]="uploading()">
                <app-icon name="upload" /> {{ uploading() ? 'Subiendo…' : 'Subir imagen' }}
              </button>
            </div>
          </form>
        }
      }
    </section>
  `,
  styles: `
    .shot{display:grid;grid-template-columns:auto 160px minmax(0,1fr) auto;gap:16px;align-items:center}
    .shot img{width:160px;height:auto;aspect-ratio:3/2;object-fit:cover;border:1px solid var(--hair);border-radius:3px;display:block;background:var(--surface)}
    .shot form{grid-column:3 / -1}
    .text strong{display:block;font-weight:600}
    .text span{display:block;font-size:13px;color:var(--soft)}
    .row-tools{display:flex;gap:6px;align-items:center}
    .upload{margin-top:24px;padding-top:20px;border-top:1px dashed var(--hair)}
    h3{font-size:15px;font-weight:700}
    @media (max-width:760px){
      .shot{grid-template-columns:auto 1fr}
      .shot img{width:100%}
      .text,.row-tools,.shot form{grid-column:1 / -1}
    }
  `,
})
export class Gallery implements OnInit {
  private api = inject(Api);
  private fileInput = viewChild<ElementRef<HTMLInputElement>>('file');
  readonly project = input.required<number>();
  protected images!: Collection<ProjectImage>;
  protected readonly file$ = signal<File | null>(null);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected alt = '';
  protected caption = '';

  ngOnInit() {
    this.images = new Collection<ProjectImage>(this.api, 'images', {
      params: { project: this.project() },
      blank: () => ({}),
      toPayload: ({ alt, caption }) => ({ alt, caption }),
    });
    this.images.load();
  }

  async upload() {
    const file = this.file$();
    if (!file) return;
    const body = new FormData();
    body.append('project', String(this.project()));
    body.append('image', file);
    body.append('alt', this.alt.trim());
    body.append('caption', this.caption.trim());
    this.uploading.set(true);
    this.uploadError.set(null);
    try {
      const image = await this.api.post<ProjectImage>('admin/images/', body);
      this.images.items.update((items) => [...items, image]);
      this.alt = '';
      this.caption = '';
      this.file$.set(null);
      const input = this.fileInput()?.nativeElement;
      if (input) input.value = '';
    } catch (error) {
      const errors = errorsOf(error);
      this.uploadError.set(errors['image']?.join(' ') ?? formError(errors) ?? 'No se pudo subir la imagen.');
    } finally {
      this.uploading.set(false);
    }
  }
}
