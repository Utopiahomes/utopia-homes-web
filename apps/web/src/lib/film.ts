// The Film section's player (plans in lib/films.ts; styles/film.css). Ported from Philodelphio on
// stoin.ai (site/philodelphio/philo.js), where it was made: one stage pinned to the screen while a long
// track scrolls past, each picture and line with its own timeline over the whole story, and lights that
// fly between points measured in the drawings, so one light can travel from scene to scene.
// Only where motion is on (BaseLayout's start script: not in the editing copy, not with reduced
// motion); elsewhere the words show in order over the film's poster picture. The page's security
// policy blocks style attributes, so every value is set here, through the style object.

import { films, type Anchor, type FilmPlan, type Track } from "./films";

const KEYS = ["x", "y", "yp", "s", "r", "o", "iris", "red"] as const;
const DEFAULTS: Record<string, number> = { x: 0, y: 0, yp: 0, s: 1, r: 0, o: 1 };
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** One value at p: before its first track its start, after a track its end, between them eased. */
function valueAt(tracks: Track[], key: string, p: number): number | undefined {
  let value: number | undefined;
  for (const [from, to, start, end] of tracks) {
    if (!(key in start)) continue;
    if (value === undefined) value = start[key];
    if (p <= from) break;
    if (p >= to) {
      value = end[key];
      continue;
    }
    return start[key] + (end[key] - start[key]) * ease((p - from) / (to - from));
  }
  return value;
}

function play(root: HTMLElement, plan: FilmPlan): void {
  const narrow = matchMedia("(max-width: 760px)").matches;
  const timeline: Record<string, Track[]> = { ...plan.timeline, ...(narrow ? plan.narrow ?? {} : {}) };
  root.classList.add("live");
  root.style.height = `${narrow ? plan.track.narrow : plan.track.wide}vh`;

  const stage = root.querySelector<HTMLElement>(".film-stage");
  if (!stage) return;
  // A site whose menu bar stays at the top (raymonddeluca.com) would cover the stage's top: the stage
  // holds still just below it instead.
  const header = document.querySelector<HTMLElement>("body > header, header.site-header, .site-header");
  const pinned = header && /sticky|fixed/.test(getComputedStyle(header).position);
  root.style.setProperty("--film-top", pinned ? `${Math.round(header.getBoundingClientRect().height)}px` : "0px");
  const els: Record<string, HTMLElement | null> = {};
  for (const id of new Set([...Object.keys(timeline), ...Object.values(plan.anchors).map((anchor) => anchor[0])])) {
    els[id] = root.querySelector<HTMLElement>(`[data-film-el="${id}"]`);
  }

  const layer = document.createElement("div");
  layer.className = "film-light-layer";
  layer.setAttribute("aria-hidden", "true");
  const lights = plan.lights.map((light) => {
    const holder = document.createElement("div");
    holder.className = "film-lt";
    const glow = document.createElement("i");
    glow.className = light.you ? "film-light you" : "film-light";
    holder.append(glow);
    layer.append(holder);
    return { ...light, el: holder };
  });
  stage.append(layer);

  /** An anchor's point on the stage right now, in px from its top left. */
  const point = (name: string, box: DOMRect): [number, number] => {
    const anchor: Anchor | undefined = plan.anchors[name];
    if (!anchor) return [0, 0];
    if (anchor[0] === "screen") return [(anchor[1] / 100) * box.width, (anchor[2] / 100) * box.height];
    const picture = els[anchor[0]]?.querySelector("img") ?? els[anchor[0]];
    if (!picture) return [0, 0];
    const r = picture.getBoundingClientRect();
    return [r.left - box.left + (anchor[1] / 100) * r.width, r.top - box.top + (anchor[2] / 100) * r.height];
  };

  const placeLight = (light: (typeof lights)[number], p: number, box: DOMRect) => {
    const keys = light.keys;
    const i = keys.findIndex((key) => key[0] > p);
    let x: number, y: number, s: number, o: number;
    if (i === 0) {
      [x, y] = point(keys[0][1], box);
      s = keys[0][2];
      o = 0;
    } else if (i === -1) {
      const key = keys[keys.length - 1];
      [x, y] = point(key[1], box);
      s = key[2];
      o = key[3];
    } else {
      const a = keys[i - 1];
      const b = keys[i];
      const t = ease((p - a[0]) / (b[0] - a[0]));
      const pa = point(a[1], box);
      const pb = a[1] === b[1] ? pa : point(b[1], box);
      x = lerp(pa[0], pb[0], t);
      y = lerp(pa[1], pb[1], t);
      s = lerp(a[2], b[2], t);
      o = lerp(a[3], b[3], t);
    }
    light.el.style.opacity = o.toFixed(3);
    light.el.style.visibility = o <= 0.001 ? "hidden" : "visible";
    light.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${Math.max(0, s).toFixed(3)})`;
  };

  let queued = false;
  const update = () => {
    queued = false;
    const track = root.getBoundingClientRect();
    if (track.bottom < -innerHeight || track.top > innerHeight * 2) return;
    const p = Math.min(1, Math.max(0, -track.top / (track.height - innerHeight)));
    for (const [id, tracks] of Object.entries(timeline)) {
      const el = els[id];
      if (!el) continue;
      const v: Record<string, number | undefined> = {};
      for (const key of KEYS) v[key] = valueAt(tracks, key, p) ?? DEFAULTS[key];
      const o = v.o ?? 1;
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o <= 0.001 ? "hidden" : "visible";
      el.style.transform = `translate3d(${(v.x ?? 0).toFixed(2)}vw, calc(${(v.y ?? 0).toFixed(2)}vh + ${(v.yp ?? 0).toFixed(2)}%), 0) scale(${(v.s ?? 1).toFixed(4)}) rotate(${(v.r ?? 0).toFixed(2)}deg)`;
      if (v.iris !== undefined) el.style.clipPath = `circle(${(v.iris * 150).toFixed(2)}vmax at var(--film-iris-x, 50%) var(--film-iris-y, 46%))`;
      if (v.red !== undefined) {
        // A colour flooding in from the lower left (0 to 1) and draining to the upper right (1 to 2).
        const k = (v.red <= 1 ? v.red : 2 - v.red) * 215;
        el.style.clipPath = v.red <= 0.001 || v.red >= 1.999
          ? "polygon(0 0, 0 0, 0 0)"
          : v.red <= 1
            ? `polygon(0% 100%, 0% ${100 - k}%, ${k}% 100%)`
            : `polygon(100% 0%, 100% ${k}%, ${100 - k}% 0%)`;
      }
    }
    const box = stage.getBoundingClientRect();
    if (plan.iris) {
      const [ix, iy] = point(plan.iris, box);
      root.style.setProperty("--film-iris-x", `${((ix / box.width) * 100).toFixed(1)}%`);
      root.style.setProperty("--film-iris-y", `${((iy / box.height) * 100).toFixed(1)}%`);
    }
    for (const light of lights) placeLight(light, p, box);
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  addEventListener("load", queue);
  update();
}

export function startFilms(): void {
  if (!document.documentElement.classList.contains("motion")) return;
  document.querySelectorAll<HTMLElement>("[data-film]").forEach((root) => {
    const plan = films[root.dataset.film ?? ""];
    if (plan) play(root, plan);
  });
}
