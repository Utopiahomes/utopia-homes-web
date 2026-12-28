"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Wordmark } from "@/components/Wordmark";

// The menu links: the site's own, then pages the owner added in Stoin's editor, in the order the
// owner set (apps/web/src/lib/menu.ts, 2026-11-27). Without them, the site's own five.
// A name the owner made bold, larger or another colour has its class with it (28 Dec 2026): the build puts that class
// on the finished page, but not in this header, so "make Stays bold in the menu" showed in the editor and never here.
export type MenuLink = { id: string; href: string; label: string; hidden?: boolean; className?: string };
const SITE_LINKS: MenuLink[] = [
  { id: "stays", href: "/stays", label: "Stays" },
  { id: "destinations", href: "/destinations/wildwood-new-jersey", label: "WW / Cape May" },
  { id: "owners", href: "/list-your-home", label: "Owners" },
  { id: "design", href: "/design", label: "Design" },
  { id: "about", href: "/about", label: "About" },
];

// Small links under the phone menu. One the owner puts in the menu itself (Stoin's All pages, 28 Dec 2026) isn't
// repeated here: the FAQ showed twice on phones.
const PHONE_LINKS = [
  { href: "/contact", label: "Contact" },
  { href: "/membership", label: "Membership" },
  { href: "/faq", label: "FAQ" },
];

// The button at the right of the menu: the owner's words and address (site-content/navigation.json
// "header" and links.json, read in BaseLayout). They were typed in here, so "change the button at the top to
// Book now" went to the Stoin team (24 Dec 2026). This header is drawn again in the browser, where a wording
// mark would show, so the public site gets plain words, a size class, and null for a button taken off.
export type HeaderButton = { label: string; href?: string; className?: string } | null;
export type HeaderButtons = { site: HeaderButton; design: HeaderButton };
const SITE_BUTTONS: HeaderButtons = { site: { label: "View stays" }, design: { label: "Start My Design Profile" } };

export function SiteHeader({ links = SITE_LINKS, edit = false, listMeta = "", buttons = SITE_BUTTONS }: { links?: MenuLink[]; edit?: boolean; listMeta?: string; buttons?: HeaderButtons }) {
  // The editing copy marks the list for Stoin's editor, which shows a new order straight away.
  const listAttrs = edit ? { "data-stoin-list": "menu" } : {};
  const itemAttrs = (link: MenuLink) => (edit ? { "data-stoin-list-item": link.id, hidden: link.hidden || undefined } : {});
  const name = (link: MenuLink) => (link.className ? <span className={link.className}>{link.label}</span> : link.label);
  let number = 0;
  return (
    <header className="site-header">
      <Link href="/" aria-label="Utopia Homes home">
        <Wordmark />
      </Link>
      <nav className="desktop-primary" aria-label="Primary navigation">
        {listMeta && <template data-stoin-list-meta={listMeta}></template>}
        <span className="menu-links" {...listAttrs}>
          {links.map((link) => <Link key={link.id} href={link.href} {...itemAttrs(link)}>{name(link)}</Link>)}
        </span>
      </nav>
      <Suspense fallback={<HeaderCtaLink button={buttons.site} href="/stays" />}>
        <HeaderCta buttons={buttons} />
      </Suspense>
      <details className="mobile-menu">
        <summary>
          <span>Menu</span>
          <i aria-hidden="true" />
        </summary>
        <div className="mobile-menu-panel">
          <nav aria-label="Mobile navigation">
            <span className="menu-links" {...listAttrs}>
              {links.map((link) => (
                <Link key={link.id} href={link.href} {...itemAttrs(link)}>
                  <span>{String(link.hidden ? 0 : ++number).padStart(2, "0")}</span>{name(link)}
                </Link>
              ))}
            </span>
          </nav>
          <div className="mobile-secondary">
            {PHONE_LINKS.filter((small) => !links.some((link) => !link.hidden && link.href.replace(/\/$/, "") === small.href)).map((small) => <Link key={small.href} href={small.href}>{small.label}</Link>)}
          </div>
        </div>
      </details>
    </header>
  );
}

function HeaderCta({ buttons }: { buttons: HeaderButtons }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const designPage = pathname.startsWith("/design");
  const audience =
    searchParams.get("audience") === "personal" ? "personal" : "rental";
  return designPage
    ? <HeaderCtaLink button={buttons.design} href={`/design/quote?audience=${audience}`} />
    : <HeaderCtaLink button={buttons.site} href="/stays" />;
}

function HeaderCtaLink({ button, href }: { button: HeaderButton; href: string }) {
  if (!button) return null;
  const to = button.href ?? href;
  return (
    <Link className="header-cta" href={to} {...(to.startsWith("https://") ? { target: "_blank", rel: "noopener" } : {})}>
      {button.className ? <span className={button.className}>{button.label}</span> : button.label}{" "}
      <span aria-hidden="true">↗</span>
    </Link>
  );
}
