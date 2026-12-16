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
  readonly reverting = signal<number | null>(null);
  readonly canPublish = computed(() => this.changes.pending() && this.state() !== 'sending' && this.reverting() === null);

  async publish() {
    if (this.canPublish()) await this.send({});
  }

  /** Vuelve a pedir la compilación de una publicación que no llegó al sitio. */
  async retry(id: number) {
    if (this.state() !== 'sending' && this.reverting() === null) await this.send({ retry: id });
  }

  private async send(body: { retry?: number }) {
    this.state.set('sending');
    this.message.set('');
    try {
      const event = await this.api.post<PublishEvent | null>('admin/publish/', body);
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

  async undo(id: number) {
    if (this.state() === 'sending' || this.reverting() !== null) return false;
    this.reverting.set(id);
    try {
      await this.api.post(`admin/publish/changes/${id}/undo/`);
      await this.api.refreshChanges();
      return true;
    } finally {
      this.reverting.set(null);
    }
  }

  dismiss() {
    this.state.set('idle');
    this.message.set('');
  }
}
