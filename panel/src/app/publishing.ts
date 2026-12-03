import { Injectable, inject, signal } from '@angular/core';
import { Api, Changes, errorsOf, formError } from './core/api';

@Injectable({ providedIn: 'root' })
export class Publishing {
  private api = inject(Api);
  private changes = inject(Changes);
  readonly state = signal<'idle' | 'sending' | 'sent' | 'error'>('idle');
  readonly message = signal('');
  readonly attempts = signal(0);

  async publish() {
    this.state.set('sending');
    this.message.set('');
    try {
      await this.api.post('admin/publish/');
      this.changes.clear();
      this.state.set('sent');
      this.message.set('Publicación enviada. El sitio se actualiza en uno o dos minutos.');
    } catch (error) {
      this.state.set('error');
      this.message.set(`No se pudo publicar. ${formError(errorsOf(error)) ?? ''}`.trim());
    } finally {
      this.attempts.update((n) => n + 1);
    }
  }

  dismiss() {
    this.state.set('idle');
    this.message.set('');
  }
}
