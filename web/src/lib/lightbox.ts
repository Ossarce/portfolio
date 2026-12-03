type Slide = { src: string; alt: string; caption: string };

const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function transition(change: () => void) {
  if (!document.startViewTransition || reduceMotion()) {
    change();
    return Promise.resolve();
  }
  return document.startViewTransition(change).finished;
}

let slides: Slide[] = [];
let index = 0;
let startIndex = 0;
let origin: HTMLImageElement | null = null;
let originName = "";

const dialog = () => document.querySelector<HTMLDialogElement>("dialog.lightbox")!;

function render() {
  const d = dialog();
  const slide = slides[index];
  const img = d.querySelector("img")!;
  img.src = slide.src;
  img.alt = slide.alt;
  d.querySelector("figcaption")!.textContent = slide.caption;
  d.querySelector(".count")!.textContent = `${index + 1} / ${slides.length}`;
  d.classList.toggle("single", slides.length < 2);
}

export function openLightbox(items: Slide[], start: number, source?: HTMLImageElement) {
  slides = items;
  index = start;
  startIndex = start;
  origin = source ?? null;
  originName = origin?.style.viewTransitionName ?? "";
  const d = dialog();
  const big = d.querySelector("img")!;
  if (origin) origin.style.viewTransitionName = "lightbox";
  big.style.viewTransitionName = "";
  transition(() => {
    render();
    if (origin) origin.style.viewTransitionName = originName;
    big.style.viewTransitionName = "lightbox";
    d.showModal();
  }).then(() => (big.style.viewTransitionName = ""));
}

function close() {
  const d = dialog();
  const big = d.querySelector("img")!;
  // Vuelve a su miniatura solo si sigue mostrando la imagen con la que se abrió.
  const target = index === startIndex ? origin : null;
  big.style.viewTransitionName = target ? "lightbox" : "";
  transition(() => {
    big.style.viewTransitionName = "";
    if (target) target.style.viewTransitionName = "lightbox";
    d.close();
  }).then(() => {
    if (target) target.style.viewTransitionName = originName;
  });
}

function step(delta: number) {
  index = (index + delta + slides.length) % slides.length;
  render();
}

export function setupLightbox() {
  const d = dialog();
  d.querySelector(".lb-close")!.addEventListener("click", close);
  d.querySelector(".lb-prev")!.addEventListener("click", () => step(-1));
  d.querySelector(".lb-next")!.addEventListener("click", () => step(1));
  d.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  d.addEventListener("click", (event) => {
    if (event.target === d) close();
  });
  d.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });

  document.addEventListener("click", (event) => {
    const trigger = (event.target as Element).closest<HTMLElement>("[data-zoom]");
    if (!trigger) return;
    const owner = trigger.closest<HTMLElement>("[data-slides]")!;
    const items: Slide[] = JSON.parse(owner.dataset.slides!);
    const source = trigger.querySelector("img") ?? owner.querySelector<HTMLImageElement>("img");
    openLightbox(items, Number(trigger.dataset.zoom ?? 0), source ?? undefined);
  });
}
