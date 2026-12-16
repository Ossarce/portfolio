import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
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

      <p class="sr" role="status">{{ announcement() }}</p>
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
                      <form class="sheet" (ngSubmit)="saveTexts()">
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
                        <button type="button" class="btn small" [disabled]="replacing() !== null && replacing() !== image.id" [attr.aria-busy]="replacing() === image.id"
                          [attr.aria-label]="(replacing() === image.id ? 'Subiendo… imagen ' : 'Reemplazar imagen ') + (i + 1)" (click)="pick(image)">
                          {{ replacing() === image.id ? 'Subiendo…' : 'Reemplazar' }}
                        </button>
                        <button type="button" class="btn small" (click)="images.edit(image)">Editar textos</button>
                        <app-confirm [label]="'Borrar imagen ' + (i + 1)" question="¿Borrar esta imagen?" (confirmed)="images.remove(image)" />
                      </div>
                    }
                    @if (replaceResult(); as result) {
                      @if (result.id === image.id) {
                        <p class="result" [class.form-error]="result.failed" [attr.role]="result.failed ? 'alert' : null">{{ result.text }}</p>
                      }
                    }
                  </div>
                </li>
              }
            </ol>
            <input #replacement type="file" accept="image/*" hidden (change)="replace()" />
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
    .result{grid-column:3 / -1;margin:0;font-size:14px}
    .result:not(.form-error){color:var(--soft)}
    .upload{margin-top:24px;padding-top:20px;border-top:1px dashed var(--hair)}
    h3{font-size:15px;font-weight:700}
    @media (max-width:1000px){
      .shot{grid-template-columns:auto 160px minmax(0,1fr)}
      .order,.shot img{grid-row:1 / span 2}
      .row-tools{grid-column:3;flex-wrap:wrap}
    }
    @media (max-width:760px){
      .shot{grid-template-columns:auto 1fr}
      .order,.shot img{grid-row:auto}
      .shot img{width:100%}
      .text,.row-tools,.result,.shot form{grid-column:1 / -1}
    }
  `,
})
export class Gallery implements OnInit {
  private api = inject(Api);
  private fileInput = viewChild<ElementRef<HTMLInputElement>>('file');
  private replacement = viewChild<ElementRef<HTMLInputElement>>('replacement');
  private target: ProjectImage | null = null;
  readonly project = input.required<number>();
  protected images!: Collection<ProjectImage>;
  protected readonly file$ = signal<File | null>(null);
  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly replacing = signal<number | null>(null);
  protected readonly replaceResult = signal<{ id: number; text: string; failed: boolean } | null>(null);
  protected readonly announcement = computed(() => {
    if (this.replacing() !== null) return 'Subiendo imagen…';
    const result = this.replaceResult();
    return result && !result.failed ? result.text : '';
  });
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

  protected pick(image: ProjectImage) {
    // El botón en curso no se desactiva para no perder el foco del teclado.
    if (this.replacing() !== null) return;
    this.target = image;
    this.replacement()?.nativeElement.click();
  }

  protected async replace() {
    const input = this.replacement()?.nativeElement;
    const file = input?.files?.[0];
    const id = this.target?.id;
    if (!input || !file || id === undefined) return;
    const body = new FormData();
    body.append('image', file);
    // Sin vaciarlo, elegir de nuevo el mismo archivo no dispara «change».
    input.value = '';
    this.replacing.set(id);
    this.replaceResult.set(null);
    try {
      const updated = await this.api.patch<ProjectImage>(`admin/images/${id}/`, body);
      this.images.items.update((items) => items.map((item) => (item.id === id ? updated : item)));
      this.replaceResult.set({ id, text: 'Imagen reemplazada. Revisa que el texto alternativo todavía la describa.', failed: false });
    } catch (error) {
      const errors = errorsOf(error);
      this.replaceResult.set({ id, text: errors['image']?.join(' ') ?? formError(errors) ?? 'No se pudo reemplazar la imagen.', failed: true });
    } finally {
      this.replacing.set(null);
    }
  }

  protected async saveTexts() {
    const id = this.images.editing();
    await this.images.save();
    if (this.images.editing() === null && this.replaceResult()?.id === id) this.replaceResult.set(null);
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
