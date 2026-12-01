// The Story section's motion (styles/story.css). Ray, 2026-12-01: "the whole point of the design is
// so that the scroll is not vertical. So that some scroll differently than others." The first
// version moved each scene as one block, so the page read as one plain vertical scroll. Now each
// layer moves at its own speed as the scene passes:
// - the art behind drifts slower than the page (--story-drift);
// - the words linger, moving slower than the page (--linger);
// - the art in front rises faster than the page, so the next scene's silhouette sweeps up over the
//   words (--rise; a strip of the next colour under it fills the space it rises from);
// - a scene marked "sideways" runs its statement as a band sliding left while you scroll down, like
//   the marquee on the Utopia site's Stoin page (--slide).
// Only where motion is on (BaseLayout's start script: not in the edit copy, not with reduced
// motion). The page's security policy blocks style attributes, so the values are set here.

const DRIFT_VH = 12;
const LINGER_VH = 10;
const RISE_VH = 30;
const BAND_COPIES = 6;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A sideways scene's statement becomes a band of copies; screen readers keep the one statement. */
function makeBand(scene: HTMLElement): void {
  const line = scene.querySelector<HTMLElement>(".story-words h2, .story-words .story-line");
  if (!line || line.querySelector(".story-band")) return;
  const text = (line.textContent ?? "").trim();
  if (!text) return;
  line.setAttribute("aria-label", text);
  const band = document.createElement("span");
  band.className = "story-band";
  band.setAttribute("aria-hidden", "true");
  for (let i = 0; i < BAND_COPIES; i += 1) {
    const copy = document.createElement("span");
    copy.textContent = text;
    band.append(copy);
  }
  line.textContent = "";
  line.append(band);
}

export function startStory(): void {
  const scenes = Array.from(document.querySelectorAll<HTMLElement>("[data-story] .story-scene"));
  if (!scenes.length || !document.documentElement.classList.contains("motion")) return;
  scenes.filter((scene) => scene.dataset.move === "sideways").forEach(makeBand);
  let queued = false;
  const update = () => {
    queued = false;
    const height = window.innerHeight;
    for (const scene of scenes) {
      const box = scene.getBoundingClientRect();
      if (box.bottom < -height || box.top > height * 2) continue;
      // 0 as the scene's top enters from below, 1 as its bottom leaves at the top.
      const progress = clamp((height - box.top) / (height + box.height));
      scene.style.setProperty("--story-drift", `${((progress - 0.5) * DRIFT_VH).toFixed(2)}vh`);
      scene.style.setProperty("--linger", `${((progress - 0.5) * LINGER_VH).toFixed(2)}vh`);
      // Lowered while the scene arrives, settled by the time it fills the screen.
      const rise = clamp((0.62 - progress) / 0.42) * RISE_VH * (height / 100);
      scene.style.setProperty("--rise", `${rise.toFixed(1)}px`);
      const copy = scene.querySelector<HTMLElement>(".story-band > span");
      if (copy) scene.style.setProperty("--slide", `${(-copy.offsetWidth * (0.25 + progress * 1.5)).toFixed(1)}px`);
    }
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue);
  update();
}
