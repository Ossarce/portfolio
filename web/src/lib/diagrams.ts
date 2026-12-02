import type { AstroComponentFactory } from "astro/runtime/server/index.js";

const modules = import.meta.glob<{ default: AstroComponentFactory }>("../diagrams/*.astro", { eager: true });

export const diagramFor = (slug: string) => modules[`../diagrams/${slug}.astro`]?.default ?? null;
