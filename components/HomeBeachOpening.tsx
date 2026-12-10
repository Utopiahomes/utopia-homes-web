import Image from "next/image";
import type { ReactNode } from "react";
import { PierLights, ShoreNow } from "@/components/ShoreNow";
import { wording } from "@/lib/edit/wording";

// Ray, 2026-12-09: "I'd want her [Lyra] the very top of the home page. You can remove the booking
// wide bar at the top, and there is too much scroll before her". The beach stays behind a short
// headline, Lyra's card and stage (children) sit right under it in the first screen, and the
// search bar, scroll cue and second full-screen statement are gone.
export function HomeBeachOpening({ children }: { children?: ReactNode }) {
  const { hero } = wording.home;
  return <section className="home-beach-opening" aria-labelledby="home-hero-title">
    <div className="home-beach-sticky" aria-hidden="true">
      <div className="home-beach-media">
        <Image
          className="home-beach-image"
          src="/images/home/wildwoods-beach-summer.jpg"
          alt="Busy summer beach in the Wildwoods with amusement pier rides in the distance"
          fill
          priority
          sizes="100vw"
        />
        <div className="home-beach-wash" />
        <PierLights />
      </div>
    </div>

    <div className="home-beach-scenes">
      <div className="home-beach-hero">
        <ShoreNow />
        <p>{hero.kicker}</p>
        <h1 id="home-hero-title">{hero.titleLine1} <em>{hero.titleLine2}</em></h1>
      </div>
      {children}
    </div>
  </section>;
}
