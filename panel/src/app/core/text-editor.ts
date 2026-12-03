import { ChangeDetectionStrategy, Component, ElementRef, computed, input, model, viewChild } from '@angular/core';
import { blocks } from './text';

let next = 0;

@Component({
  selector: 'app-text-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="editor-box" [class.invalid]="invalid()">
      <div class="toolbar" role="toolbar" [attr.aria-controls]="id">
        <button type="button" class="tool" (click)="bold()" title="Negrita (Ctrl+B)" aria-label="Negrita"><b>N</b></button>
        <button type="button" class="tool" (click)="list()" title="Lista con viñetas" aria-label="Lista con viñetas">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><rect x="4" y="5" width="2" height="2" /><rect x="4" y="11" width="2" height="2" /><rect x="4" y="17" width="2" height="2" /></svg>
        </button>
        <span class="syntax">Línea en blanco: párrafo nuevo · <code>- </code> viñeta · <code>**texto**</code> negrita</span>
      </div>
      <div class="panes">
        <textarea
          #area
          [id]="id"
          [rows]="rows()"
          [value]="value()"
          [attr.aria-invalid]="invalid()"
          [attr.aria-label]="label()"
          (input)="value.set(area.value)"
          (keydown)="shortcut($event)"
        ></textarea>
        <div class="preview" aria-label="Vista previa" role="region">
          <span class="preview-label">Vista previa</span>
          @for (block of preview(); track $index) {
            @if (block.kind === 'p') {
              <p>@for (s of block.spans; track $index){<span [class.b]="s.bold">{{ s.text }}</span>}</p>
            } @else {
              <ul>
                @for (item of block.items; track $index) {
                  <li>@for (s of item; track $index){<span [class.b]="s.bold">{{ s.text }}</span>}</li>
                }
              </ul>
            }
          } @empty {
            <p class="none">Escribe a la izquierda para ver cómo queda en el sitio.</p>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .editor-box{border:1px solid var(--hair);border-radius:3px;background:var(--paper);transition:border-color .15s}
    .editor-box:focus-within{border-color:var(--accent);outline:2px solid var(--accent);outline-offset:-1px}
    .editor-box.invalid{border-color:var(--danger)}
    .toolbar{display:flex;align-items:center;gap:4px;padding:4px 6px;border-bottom:1px solid var(--hair);background:var(--surface)}
    .tool{display:inline-grid;place-items:center;width:32px;height:30px;border:0;border-radius:3px;background:none;color:var(--ink);font:inherit;font-size:15px;cursor:pointer}
    .tool:hover{background:var(--tint)}
    .tool svg{fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round}
    .tool rect{fill:currentColor;stroke:none}
    .syntax{margin-left:auto;font-size:12px;color:var(--soft);padding-right:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    code{font-size:12px;background:var(--tint);padding:0 3px;border-radius:2px}
    .panes{display:grid;grid-template-columns:1fr 1fr}
    textarea{border:0;border-radius:0;background:none;min-height:160px;resize:vertical;outline:none}
    textarea:focus-visible{outline:none}
    .preview{border-left:1px solid var(--hair);padding:10px 14px 14px;font-size:15px;line-height:1.55;overflow-wrap:anywhere}
    .preview-label{display:block;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--soft);margin-bottom:6px}
    .preview p + p,.preview p + ul,.preview ul + p,.preview ul + ul{margin-top:10px}
    .preview ul{list-style:none;display:grid;gap:6px}
    .preview li{position:relative;padding-left:16px}
    .preview li::before{content:"";position:absolute;left:0;top:.6em;width:6px;height:6px;background:var(--accent)}
    .preview .b{font-weight:650}
    .preview .none{color:var(--soft)}
    @media (max-width:760px){.panes{grid-template-columns:1fr}.preview{border-left:0;border-top:1px solid var(--hair)}.syntax{display:none}}
  `,
})
export class TextEditor {
  readonly value = model('');
  readonly label = input('Texto');
  readonly rows = input(8);
  readonly invalid = input(false);
  protected readonly id = `text-editor-${next++}`;
  protected readonly preview = computed(() => blocks(this.value()));
  private area = viewChild.required<ElementRef<HTMLTextAreaElement>>('area');

  protected shortcut(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
      event.preventDefault();
      this.bold();
    }
  }

  protected bold() {
    const area = this.area().nativeElement;
    const { selectionStart: start, selectionEnd: end } = area;
    const selected = area.value.slice(start, end);
    this.replace(start, end, `**${selected}**`);
    area.setSelectionRange(start + 2, start + 2 + selected.length);
  }

  protected list() {
    const area = this.area().nativeElement;
    const text = area.value;
    const start = text.lastIndexOf('\n', area.selectionStart - 1) + 1;
    const endBreak = text.indexOf('\n', area.selectionEnd);
    const end = endBreak === -1 ? text.length : endBreak;
    const lines = text.slice(start, end).split('\n');
    const allItems = lines.every((line) => /^[-*]\s/.test(line) || !line.trim());
    const changed = lines
      .map((line) => (allItems ? line.replace(/^[-*]\s+/, '') : line.trim() && !/^[-*]\s/.test(line) ? `- ${line}` : line))
      .join('\n');
    this.replace(start, end, changed || '- ');
    area.setSelectionRange(start, start + (changed || '- ').length);
  }

  // execCommand mantiene el deshacer (Ctrl+Z) del navegador; asignar .value lo borra.
  private replace(start: number, end: number, text: string) {
    const area = this.area().nativeElement;
    area.focus();
    area.setSelectionRange(start, end);
    if (!document.execCommand?.('insertText', false, text)) {
      area.setRangeText(text, start, end, 'end');
      area.dispatchEvent(new Event('input'));
    }
  }
}

