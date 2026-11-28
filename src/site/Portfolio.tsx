import { useEffect, useRef, type ComponentProps, type MouseEvent } from "react";
import { profile } from "../content/profile";
import { peephole, usePeephole } from "../stage/peephole/controller";

/** The owner's own Buy Me a Coffee page (his site: src/os/data.ts `links.coffee`). */
const COFFEE_URL = "https://buymeacoffee.com/joshuakoo";

const FIRST_INPUT = ["pointermove", "pointerdown", "touchstart", "keydown"] as const;

const WORK = [
  ["Code & experiments", "Public projects on GitHub", "https://github.com/jkdreamr"],
  ["Music & sounds", "Listen on SoundCloud", "https://soundcloud.com/atkelix"],
  ["JOSHUA.EXE", "A very unserious, playable small world", "/play"],
] as const;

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
 * The portfolio. Quiet on purpose: the only secret is the first "o" of
 * "koo", which is a real <button> in the heading. The page is one sheet of
 * paper and the "o" is its weak spot: a tap dents and creases it, three taps
 * crack it, and a pull tears the page open onto the world underneath (see
 * src/stage/peephole).
 */
export function Portfolio({ path, year }: { path: string; year: number }) {
  const root = useRef<HTMLDivElement>(null);
  const letter = useRef<HTMLButtonElement>(null);
  const armed = usePeephole((s) => s.armed);

  useEffect(() => {
    const page = root.current;
    if (!page || !letter.current) return;
    peephole.attach(page, letter.current);
    // The paper's small responses (and the "o"'s tap mark) are one small
    // chunk, fetched on the visitor's first input: an untouched page stays
    // at its four requests.
    let stop: (() => void) | undefined;
    let gone = false;
    const first = (e: Event) => {
      for (const type of FIRST_INPUT) window.removeEventListener(type, first, true);
      void import("./paperTouch").then((m) => {
        if (!gone) stop = m.startPaperTouch(page, e);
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
      <header className="site-header">
        <a href="/" className="wordmark">
          JOSHUA KOO
        </a>
      </header>
      <main className="editorial">
        <h1 aria-label="joshua koo">
          <span aria-hidden="true">joshua k</span>
          <button
            ref={letter}
            type="button"
            className="loose-letter"
            data-paper-skip=""
            aria-label="The letter o. Tap it to crease the paper; hold Enter or drag it to open the page."
            aria-describedby="peephole-hint"
          >
            o
          </button>
          {/* What taps leave on the paper (src/stage/peephole/mark.ts). */}
          <canvas className="paper-mark" data-paper-skip="" aria-hidden="true" />
          <span aria-hidden="true">
            o<span className="name-period">.</span>
          </span>
        </h1>
        <p id="peephole-hint" className="sr-only">
          Something lives under this page. A tap or a short press of Enter
          creases the paper at the letter, and the third cracks it. Arrow keys
          nudge the letter, holding Enter or Space pulls it until the page
          tears, and Escape lets go.
        </p>
        <p className="bio">{profile.bio}</p>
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
            <p>
              I’m Joshua. I study CS + math at Stanford, cox, and am an
              investment intern at CRV.
            </p>
            <p>
              This is my personal corner of the internet. You can also explore
              an original little game world — no account needed.
            </p>
          </section>
        )}
        {path === "/work" && (
          <section className="editorial-content">
            <h2>Work</h2>
            <ul className="work-list">
              {WORK.map(([title, note, href]) => (
                <li key={href}>
                  <a
                    href={href}
                    {...(href.startsWith("http")
                      ? { target: "_blank", rel: "noreferrer" }
                      : {
                          // Into the world: once it is warm the page tears
                          // open in place; otherwise the link is followed.
                          onPointerEnter: () => peephole.intent(),
                          onFocus: () => peephole.intent(),
                          onClick: (e: MouseEvent<HTMLAnchorElement>) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                            if (peephole.playLink()) e.preventDefault();
                          },
                        })}
                  >
                    <b>{title}</b>
                    <small>{note}</small>
                  </a>
                </li>
              ))}
            </ul>
          </section>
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
        <span>{`© ${year} JOSHUA KOO`}</span>
      </footer>
    </div>
  );
}
