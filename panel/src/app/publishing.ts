import { Injectable, computed, inject, signal } from '@angular/core';
import { Api, Changes, errorsOf, formError } from './core/api';
import { PublishEvent } from './core/models';

@Injectable({ providedIn: 'root' })
export class Publishing {
  private api = inject(Api);
  private changes = inject(Changes);
  readonly state = signal<'idle' | 'sending' | 'sent' | 'error'>('idle');
  readonly message = signal('');
  readonly attempts = signal(0);
  readonly canPublish = computed(() => this.changes.pending() && this.state() !== 'sending');

  async publish() {
    if (!this.canPublish()) return;
    this.state.set('sending');
    this.message.set('');
    try {
      const event = await this.api.post<PublishEvent | null>('admin/publish/');
      await this.api.refreshChanges(false);
      this.state.set('sent');
      this.message.set(event
        ? 'Publicación enviada. El sitio se actualiza en uno o dos minutos.'
        : 'No hay cambios pendientes de publicar.');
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
