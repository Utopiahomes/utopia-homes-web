// The Slider section (Ray, 2026-12-27: "slider - where the pictures slide to the right in a scroll and then
// have specifications for that (left right / up down, etc.)"). One picture steps on, the row waits, and it
// goes round for ever. The pictures themselves move, never copies of them, so in the editing copy each one
// can still be clicked and changed. Without this script the row is a plain one people swipe (styles/added.css).

const WAIT: Record<string, number> = { slow: 5200, normal: 3200, fast: 1500 };
const GLIDE_MS = 900;
const started = new WeakSet<HTMLElement>();

function start(slider: HTMLElement, editing: boolean): void {
  if (started.has(slider)) return;
  started.add(slider);
  const row = slider.querySelector<HTMLElement>(".row-slider");
  if (!row) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = window.matchMedia("(max-width: 700px)");
  let playing = !still;
  let held = false;
  let seen = editing;
  let at = 0;
  let timer = 0;
  let frame = 0;

  const pictures = () => (Array.from(row.children) as HTMLElement[]).filter((item) => !item.hidden && !item.hasAttribute("data-stoin-template"));
  const upright = () => slider.dataset.direction === "up" || slider.dataset.direction === "down";
  const back = () => slider.dataset.direction === "right" || slider.dataset.direction === "down";
  // Never as many as there are pictures: the one coming in is always waiting just outside.
  const showing = (count: number) => Math.max(1, Math.min(phone.matches && !upright() ? 1 : Number(slider.dataset.show) || 1, count - 1));

  const place = () => {
    const items = pictures();
    const count = items.length;
    const show = showing(count);
    slider.classList.add("slider-on");
    slider.classList.toggle("slider-one", count < 2);
    slider.style.setProperty("--show", String(show));
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const step = ((upright() ? row.clientHeight : row.clientWidth) + gap) / show;
    items.forEach((item, index) => {
      let spot = count > 1 ? (((index - at) % count) + count) % count : 0;
      if (count > 1 && spot > count - 1) spot -= count;
      const far = Math.round(spot * step * 100) / 100;
      item.style.translate = upright() ? `0 ${far}px` : `${far}px 0`;
      // Out of sight is out of reach for a keyboard or a screen reader too.
      item.toggleAttribute("aria-hidden", false);
      if (spot > show - 0.01 || spot < -0.99) item.setAttribute("aria-hidden", "true");
    });
  };

  const wait = (ms = WAIT[slider.dataset.speed ?? "normal"] ?? WAIT.normal) => {
    window.clearTimeout(timer);
    if (playing) timer = window.setTimeout(() => (held || !seen || document.hidden ? wait() : go(back() ? -1 : 1)), ms);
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
    pause?.setAttribute("aria-label", playing ? "Pause the pictures" : "Play the pictures");
    slider.toggleAttribute("data-paused", !playing);
  };
  pause?.addEventListener("click", () => {
    playing = !playing;
    say();
    wait(300);
  });
  slider.querySelector("[data-slider-back]")?.addEventListener("click", () => go(-1));
  slider.querySelector("[data-slider-next]")?.addEventListener("click", () => go(1));
  row.addEventListener("pointerenter", (event) => { held = event.pointerType === "mouse" && !editing; });
  row.addEventListener("pointerleave", () => { held = false; });
  slider.addEventListener("focusin", (event) => { held = !editing && (event.target as HTMLElement).matches(":focus-visible"); });
  slider.addEventListener("focusout", () => { held = false; });
  // A swipe goes one on or one back; up and down stay the page's own scroll.
  let from: number | null = null;
  row.addEventListener("pointerdown", (event) => { from = event.pointerType === "mouse" ? null : event.clientX; });
  row.addEventListener("pointerup", (event) => {
    if (from !== null && Math.abs(event.clientX - from) > 36) go(event.clientX < from ? 1 : -1);
    from = null;
  });
  if (!editing) new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }).observe(slider);
  new ResizeObserver(place).observe(row);
  // The owner is choosing: each choice shows at once, and moves at once.
  if (editing) {
    new MutationObserver(() => {
      place();
      wait(500);
    }).observe(slider, { attributes: true, attributeFilter: ["data-direction", "data-show", "data-speed"] });
    new MutationObserver(place).observe(row, { childList: true });
  }
  say();
  place();
  wait(editing ? 500 : undefined);
}

/** Starts every slider on the page; in the editing copy, also the ones the owner adds. */
export function startSliders(): void {
  const editing = document.documentElement.hasAttribute("data-edit");
  const all = () => document.querySelectorAll<HTMLElement>("[data-slider]").forEach((slider) => start(slider, editing));
  all();
  if (editing) new MutationObserver(all).observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true });
}
