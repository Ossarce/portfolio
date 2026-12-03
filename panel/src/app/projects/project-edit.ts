import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, Errors, errorsOf, formError } from '../core/api';
import { Project, lines, slugify } from '../core/models';
import { TextEditor } from '../core/text-editor';
import { Confirm, Icon } from '../core/ui';
import { Cover } from './cover';
import { Decisions } from './decisions';
import { Gallery } from './gallery';
import { Results, Sections } from './blocks';

interface Draft {
  title: string;
  slug: string;
  kind: Project['kind'];
  summary: string;
  intro: string;
  highlights: string;
  technologies: string;
  repo_url: string;
  live_url: string;
  published: boolean;
}

function toDraft(project: Project | null): Draft {
  return {
    title: project?.title ?? '',
    slug: project?.slug ?? '',
    kind: project?.kind ?? 'project',
    summary: project?.summary ?? '',
    intro: project?.intro ?? '',
    highlights: project?.highlights.join('\n') ?? '',
    technologies: project?.technologies.join(', ') ?? '',
    repo_url: project?.repo_url ?? '',
    live_url: project?.live_url ?? '',
    published: project?.published ?? false,
  };
}

@Component({
  selector: 'app-project-edit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icon, Confirm, Cover, Gallery, Sections, Decisions, Results, TextEditor],
  templateUrl: './project-edit.html',
  styleUrl: './project-edit.css',
})
export default class ProjectEdit {
  private api = inject(Api);
  private router = inject(Router);
  readonly id = input<string>();

  protected readonly project = signal<Project | null>(null);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly errors = signal<Errors>({});
  protected draft = toDraft(null);
  private slugTouched = false;

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) this.load(id);
      else {
        this.project.set(null);
        this.draft = toDraft(null);
        this.slugTouched = false;
        this.status.set('ready');
      }
    });
  }

  async load(id: string) {
    this.status.set('loading');
    try {
      const project = await this.api.get<Project>(`admin/projects/${id}/`);
      this.project.set(project);
      this.draft = toDraft(project);
      this.slugTouched = true;
      this.status.set('ready');
    } catch {
      this.status.set('error');
    }
  }

  protected titleChanged(title: string) {
    if (!this.slugTouched) this.draft.slug = slugify(title);
  }

  protected slugChanged() {
    this.slugTouched = true;
  }

  protected error(field: string) {
    return this.errors()[field]?.join(' ') ?? null;
  }

  protected formError() {
    return formError(this.errors());
  }

  async save() {
    const payload = {
      ...this.draft,
      highlights: lines(this.draft.highlights),
      technologies: this.draft.technologies.split(',').map((name) => name.trim()).filter(Boolean),
    };
    this.saving.set(true);
    this.errors.set({});
    try {
      const current = this.project();
      if (current) {
        this.project.set(await this.api.patch<Project>(`admin/projects/${current.id}/`, payload));
        this.saved.set(true);
      } else {
        const created = await this.api.post<Project>('admin/projects/', payload);
        this.router.navigate(['/proyectos', created.id], { replaceUrl: true });
      }
    } catch (error) {
      this.errors.set(errorsOf(error));
    } finally {
      this.saving.set(false);
    }
  }

  async remove() {
    const project = this.project();
    if (!project) return;
    try {
      await this.api.delete(`admin/projects/${project.id}/`);
      this.router.navigate(['/proyectos']);
    } catch (error) {
      this.errors.set(errorsOf(error));
    }
  }
}
