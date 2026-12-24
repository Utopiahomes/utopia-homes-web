import { Fragment } from "react";
import Image from "next/image";
import { StaySearchForm } from "@/components/StaySearchForm";
import { PierLights, ShoreNow } from "@/components/ShoreNow";
import { editMode, isOff, sizeClassOf, wording } from "@/lib/edit/wording";

/** One line of the opening's wording, at the size the owner gave it. */
function Line({ name, children }: { name: string; children: string }) {
  const size = sizeClassOf(name);
  // Broken where the owner broke it; the editing copy keeps the line whole, with its marks.
  const lines = editMode ? [children] : children.split("\n");
  const words = lines.map((line, at) => <Fragment key={at}>{at > 0 && <br />}{line}</Fragment>);
  return size ? <span className={size}>{words}</span> : <>{words}</>;
}

export function HomeBeachOpening() {
  const { hero, belief } = wording.home;
  // The owner can take any of these lines off (Stoin decision D16); this part is drawn in the browser.
  const line1 = !isOff("home.hero.titleLine1");
  const line2 = !isOff("home.hero.titleLine2");
  const kicker = !isOff("home.belief.kicker");
  const title = !isOff("home.belief.title");
  return <section className="home-beach-opening" {...(line1 || line2 ? { "aria-labelledby": "home-hero-title" } : { "aria-label": "Utopia Homes" })}>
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
        {!isOff("home.hero.kicker") && <p><Line name="home.hero.kicker">{hero.kicker}</Line></p>}
        {(line1 || line2) && <h1 id="home-hero-title">{line1 && <Line name="home.hero.titleLine1">{hero.titleLine1}</Line>}{line1 && line2 && <br />}{line2 && <em><Line name="home.hero.titleLine2">{hero.titleLine2}</Line></em>}</h1>}
        <StaySearchForm variant="hero" />
        <span className="home-scroll-cue" aria-hidden="true">Scroll</span>
      </div>
      <div className="home-beach-belief">
        {kicker && <p><Line name="home.belief.kicker">{belief.kicker}</Line></p>}
        {title && <h2><Line name="home.belief.title">{belief.title}</Line></h2>}
      </div>
    </div>
  </section>;
}
