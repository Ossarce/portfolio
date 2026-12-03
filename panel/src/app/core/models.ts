export interface Project {
  id: number;
  slug: string;
  title: string;
  kind: 'project' | 'case_study';
  summary: string;
  intro: string;
  highlights: string[];
  technologies: string[];
  repo_url: string;
  live_url: string;
  cover: string | null;
  cover_alt: string;
  order: number;
  published: boolean;
  updated_at: string;
  image_count: number;
}

export interface ProjectImage {
  id: number;
  project: number;
  url: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  order: number;
}

export interface Section {
  id: number;
  project: number;
  title: string;
  body: string;
  order: number;
}

export interface DecisionOption {
  label: string;
  points: string[];
  chosen: boolean;
}

export interface Decision {
  id: number;
  project: number;
  title: string;
  rationale: string;
  order: number;
  options: DecisionOption[];
}

export interface Result {
  id: number;
  project: number;
  label: string;
  value: string;
  order: number;
}

export interface Experience {
  id: number;
  company: string;
  role: string;
  location: string;
  start: string;
  end: string | null;
  summary: string;
  order: number;
}

export interface Profile {
  name: string;
  role: string;
  headline: string;
  intro: string;
  about: string;
  location: string;
  email: string;
  github_url: string;
  linkedin_url: string;
  open_to_freelance: boolean;
}

export interface Change {
  id: number;
  user: string | null;
  created_at: string;
  action: 'created' | 'updated' | 'deleted' | 'reordered';
  kind: string;
  label: string;
  project_id: number | null;
  project_title: string;
  object_id?: number | null;
  fields: Record<string, [unknown, unknown]>;
  undoable?: boolean;
  reverted_at?: string | null;
  reverted_by?: string | null;
}

export interface PublishEvent {
  id: number;
  user: string | null;
  created_at: string;
  ok: boolean;
  detail: string;
  changes: Change[];
}

export interface PublishHistory {
  configured: boolean;
  pending: Change[];
  events: PublishEvent[];
  reverted?: Change[];
}

export const KIND_LABEL: Record<Project['kind'], string> = {
  project: 'Proyecto',
  case_study: 'Caso de estudio',
};

export function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

export function lines(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

const dateFormat = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

export function when(iso: string) {
  return dateFormat.format(new Date(iso));
}
