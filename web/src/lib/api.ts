// Obligatoria en producción: evita publicar un sitio compilado contra localhost.
const API_URL = (import.meta.env.API_URL ?? (import.meta.env.DEV ? "http://localhost:8000" : "")).replace(/\/$/, "");
if (!API_URL) {
  throw new Error("Falta API_URL para compilar el sitio.");
}
const MEDIA_BASE = (import.meta.env.MEDIA_BASE ?? (import.meta.env.DEV ? API_URL : "")).replace(/\/$/, "");

export type Profile = {
  name: string;
  role: string;
  headline: string;
  intro: string;
  location: string;
  email: string;
  github_url: string;
  linkedin_url: string;
  open_to_freelance: boolean;
};

export type ProjectImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
};

export type ProjectSummary = {
  slug: string;
  title: string;
  kind: "project" | "case_study";
  summary: string;
  highlights: string[];
  technologies: string[];
  cover: string | null;
  cover_alt: string;
  images: ProjectImage[];
};

export type Project = ProjectSummary & {
  intro: string;
  repo_url: string;
  live_url: string;
  updated_at: string;
  sections: { title: string; body: string }[];
  decisions: {
    title: string;
    rationale: string;
    options: { label: string; points: string[]; chosen: boolean }[];
  }[];
  results: { label: string; value: string }[];
};

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}/api/public/${path}`);
  if (!response.ok) {
    throw new Error(`GET ${path}: ${response.status}`);
  }
  return response.json();
}

export const getProfile = () => get<Profile>("profile/");
export const getProjects = () => get<ProjectSummary[]>("projects/");
export const getProject = (slug: string) => get<Project>(`projects/${slug}/`);

export const mediaUrl = (path: string | null) => (path ? `${MEDIA_BASE}${path}` : null);

export const galleryData = (images: ProjectImage[]) =>
  JSON.stringify(images.map((i) => ({ src: mediaUrl(i.url), alt: i.alt, caption: i.caption || i.alt })));

export const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
