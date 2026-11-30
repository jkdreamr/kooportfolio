import { useEffect, useRef, type ComponentProps } from "react";
import { ABOUT } from "../content/about";
import { profile } from "../content/profile";
import { EXPERIENCE, PROJECTS } from "../content/work";
import { peephole, usePeephole } from "../stage/peephole/controller";

/** The owner's own Buy Me a Coffee page (his site: src/os/data.ts `links.coffee`). */
const COFFEE_URL = "https://buymeacoffee.com/joshuakoo";

const FIRST_INPUT = ["pointermove", "pointerdown", "touchstart", "keydown"] as const;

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

/**
 * The portfolio. Quiet on purpose: a name, three links, and one secret. The
 * first "o" of "Koo" is a real <button> in the heading, and one press on it
 * rips the page open onto the world underneath (see src/stage/peephole).
 */
export function Portfolio({ path, year }: { path: string; year: number }) {
  const root = useRef<HTMLDivElement>(null);
  const letter = useRef<HTMLButtonElement>(null);
  const armed = usePeephole((s) => s.armed);
  // Anything that is not a sub-page renders as the landing (an unknown path
  // is served the landing's HTML, and must hydrate to the same tree).
  const home = path !== "/about" && path !== "/work" && path !== "/contact";

  useEffect(() => {
    const page = root.current;
    if (!page || !letter.current) return;
    peephole.attach(page, letter.current);
    // How the paper answers a hand (src/site/paperFeel.ts) is its own small
    // chunk, fetched on the visitor's first input: an untouched page stays
    // at its four requests.
    let stop: (() => void) | undefined;
    let gone = false;
    const first = (e: Event) => {
      for (const type of FIRST_INPUT) window.removeEventListener(type, first, true);
      void import("./paperFeel").then((m) => {
        if (!gone) stop = m.startPaperFeel(page, e);
      });
    };
    for (const type of FIRST_INPUT) window.addEventListener(type, first, { capture: true, passive: true });
    return () => {
      gone = true;
      for (const type of FIRST_INPUT) window.removeEventListener(type, first, true);
      stop?.();
      peephole.detach();
    };
  }, []);

  return (
    <div ref={root} className="portfolio" data-armed={armed ? "true" : "false"}>
      <svg className="ink-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <Ink id="ink" scale={1.1} />
        <Ink id="ink-fine" scale={0.6} />
      </svg>
      <main className={home ? "editorial home" : "editorial"}>
        <h1 aria-label="Joshua Koo">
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
        {path === "/about" && (
          <section className="editorial-content">
            <h2>About</h2>
            {ABOUT.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        )}
        {path === "/work" && (
          <div className="editorial-content work-columns">
            <section>
              <h2>Experience</h2>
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
            <h2>Contact</h2>
            <p>
              <a href={`mailto:${profile.email}`}>{profile.email}</a>
            </p>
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
  );
}
