import { useEffect, useRef, useState } from "react";
import { shoreTime, sunNow, type Sky } from "@/lib/shore/sun";

// "In the Wildwoods now": the time there, the ocean's temperature and the next sunset or sunrise,
// and the opening's photo follows the real sky (golden at sunset, evening after dark with the pier
// lit). Ray, 2026-12-01: "some kind of water temperature, sunset time, night/day element ... for
// Utopia Homes". ?shore-at=<ISO time> shows any moment (for checking night in the daytime).

function momentNow(): number {
  const at = new URLSearchParams(location.search).get("shore-at");
  const parsed = at ? Date.parse(at) : NaN;
  return Number.isFinite(parsed) ? parsed : Date.now();
}

function SkyIcon({ sky }: { sky: Sky }) {
  if (sky === "night") {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" /></svg>;
  }
  if (sky === "dusk" || sky === "dawn") {
    return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M6 17a6 6 0 0 1 12 0" /><path d="M2 17h20M12 6v2M4.9 9.9l1.4 1.4M19.1 9.9l-1.4 1.4" />
    </svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
    <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
  </svg>;
}

export function ShoreNow() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [now, setNow] = useState<number | null>(null);
  const [water, setWater] = useState<number | null>(null);

  useEffect(() => {
    setNow(momentNow());
    const timer = window.setInterval(() => setNow(momentNow()), 60_000);
    fetch("/api/shore")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { water?: number | null } | null) => {
        if (data && typeof data.water === "number") setWater(data.water);
      })
      .catch(() => undefined);
    return () => window.clearInterval(timer);
  }, []);

  const sun = now === null ? null : sunNow(now);
  useEffect(() => {
    const opening = ref.current?.closest<HTMLElement>(".home-beach-opening");
    if (opening && sun) opening.dataset.sky = sun.sky;
  }, [sun?.sky]);

  if (!sun || now === null) return <p className="shore-now" ref={ref} aria-hidden="true" />;
  const next = sun.nextSet < sun.nextRise ? `Sunset ${shoreTime(sun.nextSet)}` : `Sunrise ${shoreTime(sun.nextRise)}`;
  return <p className="shore-now" ref={ref}>
    <SkyIcon sky={sun.sky} />
    <span>In the Wildwoods now <b>{shoreTime(now)}</b></span>
    {water !== null && <span title="Ocean water temperature at NOAA's Cape May station">Ocean <b>{water}°</b></span>}
    <span>{next}</span>
  </p>;
}

// The pier's rides in the opening photo (% of the photo), lit after dark.
const PIER = [[68, 30], [70.5, 26.5], [73, 27], [75, 30.5], [78, 32], [81, 32.5], [85, 30.5], [86.5, 22], [90, 33], [95, 31], [98, 28.5]];

/** Lights on the pier rides, placed over the photo wherever its crop puts them on this screen. */
export function PierLights() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layer = ref.current;
    const image = layer?.parentElement?.querySelector("img");
    if (!layer || !image) return;
    const place = () => {
      const box = layer.getBoundingClientRect();
      const width = image.naturalWidth || 692;
      const height = image.naturalHeight || 400;
      const style = getComputedStyle(image);
      const [px, py] = style.objectPosition.split(" ").map((value) => (value.endsWith("%") ? parseFloat(value) / 100 : 0.5));
      const scale = Math.max(box.width / width, box.height / height);
      const drawnWidth = width * scale;
      const drawnHeight = height * scale;
      const left = (box.width - drawnWidth) * (px ?? 0.5);
      const top = (box.height - drawnHeight) * (py ?? 0.5);
      let zoom = 1;
      try {
        zoom = style.transform === "none" ? 1 : new DOMMatrix(style.transform).a || 1;
      } catch {
        zoom = 1;
      }
      Array.from(layer.children).forEach((dot, index) => {
        const [x, y] = PIER[index];
        const cx = box.width / 2 + (left + (x / 100) * drawnWidth - box.width / 2) * zoom;
        const cy = box.height / 2 + (top + (y / 100) * drawnHeight - box.height / 2) * zoom;
        (dot as HTMLElement).style.left = `${cx.toFixed(1)}px`;
        (dot as HTMLElement).style.top = `${cy.toFixed(1)}px`;
      });
    };
    place();
    image.addEventListener("load", place);
    window.addEventListener("resize", place);
    return () => {
      image.removeEventListener("load", place);
      window.removeEventListener("resize", place);
    };
  }, []);
  return <div className="pier-lights" ref={ref} aria-hidden="true">{PIER.map((_, index) => <i key={index} />)}</div>;
}
