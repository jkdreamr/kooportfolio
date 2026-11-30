import { useCallback, useEffect, useRef, useState, type ComponentProps, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { ABOUT } from "../content/about";
import { profile } from "../content/profile";
import { EXPERIENCE, PROJECTS } from "../content/work";
import { peephole, usePeephole } from "../stage/peephole/controller";
import { normalizePath } from "./route";

/** The owner's own Buy Me a Coffee page (his site: src/os/data.ts `links.coffee`). */
const COFFEE_URL = "https://buymeacoffee.com/joshuakoo";

const FIRST_INPUT = ["pointermove", "pointerdown", "touchstart", "keydown"] as const;

/** The pages, and their document titles (the same strings as the prerender's
 * ROUTES: tests/shell.test.ts keeps the two in step). */
export const TITLES: Record<string, string> = {
  "/": "Joshua Koo",
  "/about": "About — Joshua Koo",
  "/work": "Work — Joshua Koo",
  "/contact": "Contact — Joshua Koo",
};
/** The new sheet's slide: short, and all of the speed at the start. */
const TURN_MS = 320;
const TURN_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

/**
 * Ink on paper is never a clean vector edge: it wicks a little way along the
 * fibres. One SVG filter does that to the display type (the name and the
 * headings; body text stays crisp to read): a fine noise nudges the outline
 * by about a pixel, a slight blur wets it, and the alpha is tightened back
 * so the letter keeps its weight. `scale` is the wander in CSS px.
 */
function Ink({ id, scale }: { id: string; scale: number }) {
  return (
    <filter id={id} x="-4%" y="-12%" width="108%" height="124%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" result="fibre" />
      <feDisplacementMap in="SourceGraphic" in2="fibre" scale={scale} xChannelSelector="R" yChannelSelector="G" />
      <feGaussianBlur stdDeviation={scale * 0.2} />
      <feComponentTransfer>
        <feFuncA type="linear" slope="1.7" intercept="-0.22" />
      </feComponentTransfer>
    </filter>
  );
}

/** One nav link: plain text, with a hairline rule that grows under it on
 * hover and focus and stays under the current page. A real element, not a
 * text-decoration or a pseudo-element, so the paper rasteriser draws it. */
export function NavLink({ href, current, children, ...rest }: ComponentProps<"a"> & { current?: boolean }) {
  return (
    <a href={href} aria-current={current ? "page" : undefined} {...rest}>
      <span className="nav-text">
        {children}
        <i className="nav-rule" aria-hidden="true" />
      </span>
    </a>
  );
}
/** The middot between nav links (text, so it is on the paper too). */
export function NavDot() {
  return (
    <span className="nav-dot" aria-hidden="true">
      ·
    </span>
  );
}

/** The email, and a way to take it: text on this page cannot be selected
 * (a hand playing with the paper must not highlight words), so copying is a
 * button. */
function Email() {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    const done = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    };
    const legacy = () => {
      const t = document.createElement("textarea");
      t.value = profile.email;
      t.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(t);
      t.select();
      try {
        if (document.execCommand("copy")) done();
      } finally {
        t.remove();
      }
    };
    if (navigator.clipboard) navigator.clipboard.writeText(profile.email).then(done, legacy);
    else legacy();
  };
  return (
    <p className="email">
      <a href={`mailto:${profile.email}`}>{profile.email}</a>
      <button type="button" className="copy" onClick={copy} aria-label="Copy the email address">
        {copied ? "copied" : "copy"}
      </button>
      <span className="sr-only" role="status">
        {copied ? "Email address copied." : ""}
      </span>
    </p>
  );
}

/**
 * The portfolio. Quiet on purpose: a name, three links, and one secret. The
 * first "o" of "Koo" is a real <button> in the heading, and one press on it
 * rips the page open onto the world underneath (see src/stage/peephole).
 *
 * One document for all four pages. The name and the nav never move; a link
 * deals the next page's sheet onto the stack: it slides up from the bottom
 * edge over the old one, opaque, with its shadow ahead of it, and the old
 * page is simply covered (never faded: no double exposure). Every page is
 * in this chunk, so there is nothing to fetch. Back and Forward do the same.
 * Reduced motion: the page is swapped in place.
 */
export function Portfolio({ path: first, year }: { path: string; year: number }) {
  const root = useRef<HTMLDivElement>(null);
  const letter = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const armed = usePeephole((s) => s.armed);
  const [path, setPath] = useState(first);
  const shown = useRef(first);
  // Anything that is not a sub-page renders as the landing (an unknown path
  // is served the landing's HTML, and must hydrate to the same tree).
  const home = !(path in TITLES) || path === "/";

  /** Show `to` (already in the address bar), scrolled to `y`. */
  const turn = useCallback((to: string, y: number) => {
    const page = root.current;
    const el = sheet.current;
    const next = to in TITLES ? to : "/";
    if (!page || !el || next === shown.current) return;
    shown.current = next;
    // From here on nothing "settles in": that is for a page's first paint.
    page.classList.add("turned");
    const swap = () => {
      flushSync(() => setPath(next));
      document.title = TITLES[next];
      window.scrollTo(0, y);
      // Readers of the page hear the new one: focus goes to its heading.
      (el.querySelector("h2") ?? page.querySelector("h1"))?.focus({ preventScroll: true });
    };
    const settle = () => {
      page.classList.remove("turning");
      peephole.pageChanged();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      swap();
      settle();
      return;
    }
    // The sheet is opaque only while it moves (at rest the page is one
    // piece of paper), its grain registered with the page's.
    const top = el.getBoundingClientRect().top;
    const css = document.documentElement.style;
    css.setProperty("--sheet-y", `${Math.round(top + scrollY)}px`);
    css.setProperty("--sheet-travel", `${Math.round(Math.max(160, innerHeight - top))}px`);
    page.classList.add("turning");
    if (document.startViewTransition) {
      document.startViewTransition(swap).finished.then(settle, settle);
      return;
    }
    // No View Transitions: the same slide, over bare paper.
    swap();
    const shadow = "0 -10px 36px rgb(31 35 33 / ";
    el.animate(
      [
        { transform: `translateY(${css.getPropertyValue("--sheet-travel")})`, boxShadow: `${shadow}0.22)` },
        { boxShadow: `${shadow}0.22)`, offset: 0.75 },
        { transform: "none", boxShadow: `${shadow}0)` },
      ],
      { duration: TURN_MS, easing: TURN_EASE },
    ).finished.then(settle, settle);
  }, []);

  useEffect(() => {
    const page = root.current;
    if (!page || !letter.current) return;
    peephole.attach(page, letter.current);
    // Scroll is ours: a restored offset must not move the name mid-turn.
    history.scrollRestoration = "manual";
    const onPop = (e: PopStateEvent) => {
      const to = normalizePath(location.pathname);
      if (!/^\/play(\/|$)/.test(to)) turn(to, (e.state as { y?: number } | null)?.y ?? 0);
    };
    window.addEventListener("popstate", onPop);
    // How the paper answers a hand (src/site/paperFeel.ts) is its own small
    // chunk, fetched on the visitor's first input: an untouched page stays
    // at its four requests.
    let stop: (() => void) | undefined;
    let gone = false;
    const firstInput = (e: Event) => {
      for (const type of FIRST_INPUT) window.removeEventListener(type, firstInput, true);
      void import("./paperFeel").then((m) => {
        if (!gone) stop = m.startPaperFeel(page, e);
      });
    };
    for (const type of FIRST_INPUT) window.addEventListener(type, firstInput, { capture: true, passive: true });
    return () => {
      gone = true;
      for (const type of FIRST_INPUT) window.removeEventListener(type, firstInput, true);
      window.removeEventListener("popstate", onPop);
      stop?.();
      peephole.detach();
    };
  }, [turn]);

  /** A plain click on a link to one of the pages turns the sheet here. */
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const a = (e.target as Element).closest?.("a");
    if (!a || a.target || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href, location.href);
    const to = normalizePath(url.pathname);
    if (url.origin !== location.origin || !(to in TITLES)) return;
    e.preventDefault();
    if (to === shown.current) return;
    // Remember how far down this page was, for Back.
    history.replaceState({ ...(history.state as object | null), y: scrollY }, "");
    history.pushState({ y: 0 }, "", to);
    turn(to, 0);
  };

  return (
    <div
      ref={root}
      className="portfolio"
      data-armed={armed ? "true" : "false"}
      onClick={onClick}
      // Nothing on the paper is picked up as a ghost under a drag.
      onDragStart={(e) => e.preventDefault()}
    >
      <svg className="ink-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <Ink id="ink" scale={1.1} />
        <Ink id="ink-fine" scale={0.6} />
      </svg>
      <header className={first === "/" || !(first in TITLES) ? "masthead fresh" : "masthead"}>
        <h1 aria-label="Joshua Koo" tabIndex={-1}>
          <span aria-hidden="true">Joshua K</span>
          <button
            ref={letter}
            type="button"
            className="loose-letter"
            data-paper-skip=""
            aria-label="The letter o. Press it to tear the page open and step into the world underneath."
          >
            o
          </button>
          <span aria-hidden="true">
            o<span className="name-period">.</span>
          </span>
        </h1>
        <nav className="portfolio-nav" aria-label="Portfolio">
          <NavLink href="/about" current={path === "/about"}>
            About
          </NavLink>
          <NavDot />
          <NavLink href="/work" current={path === "/work"}>
            Work
          </NavLink>
          <NavDot />
          <NavLink href="/contact" current={path === "/contact"}>
            Contact
          </NavLink>
        </nav>
      </header>
      <div ref={sheet} className="sheet">
        <main className="page">
          {path === "/about" && (
            <section className="editorial-content">
              <h2 tabIndex={-1}>About</h2>
              {ABOUT.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </section>
          )}
          {path === "/work" && (
            <div className="editorial-content work-columns">
              <section>
                <h2 tabIndex={-1}>Experience</h2>
                <ol className="experience">
                  {EXPERIENCE.map(({ org, roles }) => (
                    <li key={org}>
                      <h3>{org}</h3>
                      {roles.map(({ title, dates, kind, note }) => (
                        <div className="role" key={title}>
                          <span>{title}</span>
                          <time>{dates}</time>
                          {(kind || note) && <small>{[kind, note].filter(Boolean).join(" · ")}</small>}
                        </div>
                      ))}
                    </li>
                  ))}
                </ol>
              </section>
              <section>
                <h2>Projects</h2>
                {PROJECTS.length > 0 && (
                  <ul className="projects">
                    {PROJECTS.map(({ name, note, href }) => (
                      <li key={name}>
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer">
                            {name}
                          </a>
                        ) : (
                          <span>{name}</span>
                        )}
                        {note && <small>{note}</small>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
          {path === "/contact" && (
            <section className="editorial-content">
              <h2 tabIndex={-1}>Contact</h2>
              <Email />
              <ul className="social-links">
                {profile.socials.map(([name, url]) => (
                  <li key={name}>
                    <a href={url} target="_blank" rel="noreferrer">
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="support-link">
                <a href={COFFEE_URL} target="_blank" rel="noreferrer">
                  Buy me a coffee
                </a>
              </p>
            </section>
          )}
        </main>
        <footer className="site-footer">
          {home ? <span>{`© ${year} Joshua Koo`}</span> : <a href="/">{`© ${year} Joshua Koo`}</a>}
        </footer>
      </div>
    </div>
  );
}
