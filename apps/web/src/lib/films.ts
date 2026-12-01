// The site's films, for the Film section (AddedSection.astro, lib/film.ts, styles/film.css).
//
// Ray, 2026-12-01, after Philodelphio on stoin.ai (a drawn story played on a screen that holds still
// while you scroll): "I would like to add this design element to some of the other pages ... most
// websites are stale and part of that is due to Wordpress and Wix making every site the same."
//
// A film is a folder, src/films/<name>/:
// - plan.json: what moves when (below);
// - film.css: where each picture and line sits on the stage, its colours and fonts;
// and its drawings in public/films/<name>/. The words are the section's rows, so the owner and Lucy
// change them in the editor; the drawings and the timing belong to the film.
//
// plan.json:
// - track: how long the story scrolls, in screen heights x 100 (vh), wide and on phones;
// - layers: the pictures and plain shapes on the stage, back to front (src: a drawing; poster: the one
//   picture shown, with the words, where motion is off; inner: a shape riding the picture, styled
//   by the film as .film-<inner>);
// - lines: each line's look (voice: spoken; poster: a tall headline) and its words before the owner
//   writes their own; line i is element "t<i+1>" in the timeline;
// - timeline: element -> tracks [from p, to p, {start}, {end}] over the whole story (p from 0 to 1);
//   between tracks a value holds. Values: x, y (vw, vh), yp (% of the element's own height),
//   s (scale), r (degrees), o (opacity), iris (0-1: a circle opening from the iris anchor), red (0-1:
//   a diagonal flood in from the lower left, 1-2: draining out to the upper right);
// - narrow: element -> tracks that replace its tracks on phones;
// - anchors: name -> a point in a drawing [element, x%, y%] (it rides that drawing as it moves) or on
//   the screen ["screen", vw, vh];
// - lights: small glowing lights that fly between anchors: keys [p, anchor, scale, opacity];
// - iris: the anchor the iris opens from.

export type Track = [number, number, Record<string, number>, Record<string, number>];
export type Anchor = [string, number, number];

export interface FilmPlan {
  title: string;
  track: { wide: number; narrow: number };
  layers: { id: string; src?: string; poster?: boolean; inner?: string }[];
  lines: { kind: "voice" | "poster"; words: string }[];
  timeline: Record<string, Track[]>;
  narrow?: Record<string, Track[]>;
  anchors: Record<string, Anchor>;
  lights: { you?: boolean; keys: [number, string, number, number][] }[];
  iris?: string;
}

const found = import.meta.glob<FilmPlan>("../films/*/plan.json", { eager: true, import: "default" });

export const films: Record<string, FilmPlan> = Object.fromEntries(
  Object.entries(found).map(([path, plan]) => [path.split("/").slice(-2)[0], plan]),
);
