// The Story section's depth (styles/story.css): as a scene scrolls through the screen, the art
// behind its words drifts slower than the page, so words and art feel like separate layers. Only
// where motion is on (BaseLayout's start script: not in the edit copy, not with reduced motion).
// The page's security policy blocks style attributes, so the drift is set here.

const DRIFT_VH = 12;

export function startStory(): void {
  const backs = Array.from(document.querySelectorAll<HTMLElement>("[data-story] .story-back"));
  if (!backs.length || !document.documentElement.classList.contains("motion")) return;
  let queued = false;
  const update = () => {
    queued = false;
    const height = window.innerHeight;
    for (const back of backs) {
      const scene = back.parentElement;
      if (!scene) continue;
      const box = scene.getBoundingClientRect();
      if (box.bottom < -height || box.top > height * 2) continue;
      // 0 as the scene's top enters from below, 1 as its bottom leaves at the top.
      const progress = Math.min(1, Math.max(0, (height - box.top) / (height + box.height)));
      back.style.setProperty("--story-drift", `${((progress - 0.5) * DRIFT_VH).toFixed(2)}vh`);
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
