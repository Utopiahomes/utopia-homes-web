// The Slider section (Ray, 2026-12-27: "slider - where the pictures slide to the right in a scroll and then
// have specifications for that (left right / up down, etc.)"). One picture steps on, the row waits, and it
// goes round for ever. The pictures themselves move, never copies of them, so in the editing copy each one
// can still be clicked and changed. Without this script the row is a plain one people swipe (styles/added.css).
// Since 28 Dec 2026 a section's own cards can take turns the same way ("have those three sections be one slider,
// which would include the text"): the section says how ("data-slider-look", layout.json "slider"), its list is
// marked data-slides, and the cards keep their words, links and keys because they are the same ones.

const WAIT: Record<string, number> = { slow: 5200, normal: 3200, fast: 1500 };
// Slides with words to read wait longer.
const READ: Record<string, number> = { slow: 9000, normal: 6500, fast: 3800 };
const GLIDE_MS = 900;
// The same buttons components/AddedSection.astro writes, for a section whose own cards became the slides.
const CONTROLS = `<div class="slider-controls"><button type="button" data-slider-back aria-label="The slide before">‹</button><button type="button" data-slider-pause aria-label="Pause the slides"><span class="slider-stop" aria-hidden="true">❚❚</span><span class="slider-play" aria-hidden="true">▶</span></button><button type="button" data-slider-next aria-label="The next slide">›</button><span class="slider-at" data-slider-at></span></div>`;
const started = new WeakSet<HTMLElement>();

function start(slider: HTMLElement, editing: boolean): void {
  if (started.has(slider)) return;
  started.add(slider);
  const own = slider.hasAttribute("data-slider-look");
  const row = slider.querySelector<HTMLElement>(own ? "[data-slides]" : ".row-slider");
  if (!row) return;
  const set = () => {
    const [direction, show, speed] = own ? (slider.dataset.sliderLook ?? "").split(" ") : [slider.dataset.direction, slider.dataset.show, slider.dataset.speed];
    return { direction, show, speed: speed || "normal" };
  };
  const off = () => own && !slider.hasAttribute("data-slider-look");
  if (own && !slider.querySelector(".slider-controls")) row.insertAdjacentHTML("afterend", CONTROLS);
  const controls = slider.querySelector<HTMLElement>(".slider-controls");
  // Words or a video among the slides: they need the whole row's height, and longer to look at.
  const wordy = () => own || !!row.querySelector(":scope > li:not([hidden]) > :is(.slide-words, .video-frame):not([hidden])");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = window.matchMedia("(max-width: 700px)");
  let playing = !still && set().speed !== "still";
  let held = false;
  let seen = editing;
  let at = 0;
  let timer = 0;
  let frame = 0;
  let watched: Element | null = null;

  const pictures = () => (Array.from(row.children) as HTMLElement[]).filter((item) => !item.hidden && !item.hasAttribute("data-stoin-template"));
  const upright = () => ["up", "down"].includes(set().direction ?? "");
  const back = () => ["right", "down"].includes(set().direction ?? "");
  // Never as many as there are pictures: the one coming in is always waiting just outside.
  const showing = (count: number) => Math.max(1, Math.min((phone.matches && !upright()) || (upright() && wordy()) ? 1 : Number(set().show) || 1, count - 1));

  const place = () => {
    if (off()) return;
    const items = pictures();
    const count = items.length;
    const show = showing(count);
    slider.classList.add("slider-on");
    slider.classList.toggle("slider-one", count < 2);
    slider.style.setProperty("--show", String(show));
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const which = slider.querySelector("[data-slider-at]");
    if (which) which.textContent = wordy() && count > 1 ? `${(((Math.round(at) % count) + count) % count) + 1} of ${count}` : "";
    const step = ((upright() ? row.clientHeight : row.clientWidth) + gap) / show;
    items.forEach((item, index) => {
      let spot = count > 1 ? (((index - at) % count) + count) % count : 0;
      if (count > 1 && spot > count - 1) spot -= count;
      const far = Math.round(spot * step * 100) / 100;
      item.style.translate = upright() ? `0 ${far}px` : `${far}px 0`;
      // Out of sight is out of reach for a keyboard or a screen reader too.
      const away = spot > show - 0.01 || spot < -0.99;
      item.toggleAttribute("aria-hidden", false);
      if (away) item.setAttribute("aria-hidden", "true");
      if (!editing) item.inert = away;
      // A video someone started stops when its slide leaves.
      const video = away && watched && item.querySelector("iframe");
      if (video && video === watched) {
        video.src = video.src;
        watched = null;
      }
    });
  };

  const wait = (ms = (wordy() ? READ : WAIT)[set().speed] ?? WAIT.normal) => {
    window.clearTimeout(timer);
    if (playing && !off()) timer = window.setTimeout(() => (held || !seen || document.hidden ? wait() : go(back() ? -1 : 1)), ms);
  };

  const go = (by: number) => {
    const count = pictures().length;
    window.cancelAnimationFrame(frame);
    if (count < 2) return wait();
    const from = Math.round(at);
    const to = from + by;
    if (still) {
      at = ((to % count) + count) % count;
      place();
      return;
    }
    const begun = performance.now();
    const move = (now: number) => {
      const part = Math.min(1, (now - begun) / GLIDE_MS);
      at = from + by * (part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2);
      place();
      if (part < 1) frame = window.requestAnimationFrame(move);
      else {
        at = ((to % count) + count) % count;
        place();
        wait();
      }
    };
    frame = window.requestAnimationFrame(move);
  };

  const pause = slider.querySelector<HTMLButtonElement>("[data-slider-pause]");
  const say = () => {
    pause?.setAttribute("aria-label", playing ? "Pause the slides" : "Play the slides");
    slider.toggleAttribute("data-paused", !playing);
    controls?.toggleAttribute("data-arrows", set().speed === "still");
  };
  pause?.addEventListener("click", () => {
    playing = !playing;
    say();
    wait(300);
  });
  // Someone reading at their own pace: slides with words stop moving by themselves for good.
  const by = (step: number) => {
    if (wordy() && !editing && playing) {
      playing = false;
      say();
    }
    go(step);
  };
  slider.querySelector("[data-slider-back]")?.addEventListener("click", () => by(-1));
  slider.querySelector("[data-slider-next]")?.addEventListener("click", () => by(1));
  row.addEventListener("pointerenter", (event) => { held = event.pointerType === "mouse" && !editing; });
  row.addEventListener("pointerleave", () => { held = false; });
  slider.addEventListener("focusin", (event) => { held = !editing && (event.target as HTMLElement).matches(":focus-visible"); });
  slider.addEventListener("focusout", () => { held = false; });
  // Someone pressed play on a video in a slide: it stays until they move on.
  window.addEventListener("blur", () => {
    const now = document.activeElement;
    if (!(now instanceof HTMLIFrameElement) || !row.contains(now)) return;
    watched = now;
    playing = false;
    say();
  });
  // A swipe goes one on or one back; up and down stay the page's own scroll.
  let from: number | null = null;
  row.addEventListener("pointerdown", (event) => { from = event.pointerType === "mouse" ? null : event.clientX; });
  row.addEventListener("pointerup", (event) => {
    if (from !== null && Math.abs(event.clientX - from) > 36) by(event.clientX < from ? 1 : -1);
    from = null;
  });
  if (!editing) new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }).observe(slider);
  new ResizeObserver(place).observe(row);
  // The owner is choosing: each choice shows at once, and moves at once.
  if (editing) {
    new MutationObserver(() => {
      if (off()) {
        // Side by side again, as the page is written.
        window.clearTimeout(timer);
        window.cancelAnimationFrame(frame);
        slider.classList.remove("slider-on", "slider-one");
        slider.style.removeProperty("--show");
        for (const item of Array.from(row.children) as HTMLElement[]) {
          item.style.removeProperty("translate");
          item.removeAttribute("aria-hidden");
        }
        return;
      }
      playing = !still && set().speed !== "still";
      say();
      place();
      wait(500);
    }).observe(slider, { attributes: true, attributeFilter: ["data-direction", "data-show", "data-speed", "data-slider-look"] });
    new MutationObserver(place).observe(row, { childList: true });
  }
  say();
  place();
  wait(editing ? 500 : undefined);
}

/** Starts every slider on the page; in the editing copy, also the ones the owner adds. */
export function startSliders(): void {
  const editing = document.documentElement.hasAttribute("data-edit");
  const all = () => document.querySelectorAll<HTMLElement>("[data-slider], [data-slider-look]").forEach((slider) => start(slider, editing));
  all();
  if (editing) new MutationObserver(all).observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-slider-look"] });
}
