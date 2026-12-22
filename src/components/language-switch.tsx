import Link from "next/link";

import { LanguageLinksRegistrar } from "@/components/language-links-registrar";

export type LanguageLink = {
  readonly locale: string;
  /** The language's own name, so a visitor recognizes it without reading ours. */
  readonly label: string;
  readonly href: string;
  /** Says so when the target is the nearest page, not this exact one. */
  readonly note?: string;
  /**
   * Load the target as a new document instead of a client-side navigation. A
   * restricted page changes language by its `?locale=` query (ADR-0032): a soft
   * navigation could keep the layout, and with it the chrome and `<html lang>`, in
   * the previous language (AB#435).
   */
  readonly documentNavigation?: true;
};

type LanguageSwitchProps = {
  /** Accessible name of the landmark, in the page's own locale. */
  label: string;
  links: readonly LanguageLink[];
};

/**
 * Explicit navigation to the other published languages of this page.
 *
 * ADR-0003 decision 7 makes language switching a deliberate choice — nothing
 * here reads `Accept-Language` — and requires the switch to say when it will
 * open a nearer page instead of an exact translation. That is what `note`
 * carries. The owner requested removing the visible note (AB#262); it remains
 * a screen-reader description of the link's actual destination.
 *
 * The link carries `lang` as well as `hrefLang`, because its text is the
 * language's own name — "suomi" inside an English page — and without it a
 * speech synthesizer pronounces that name with the wrong voice. And the note is
 * bound to the link with `aria-describedby`, so a visitor tabbing through links
 * or reading a links list hears that this one opens the parent category rather
 * than meeting the caveat only if they happen to read the surrounding text.
 *
 * The site menu carries the same links (AB#173): this switch publishes them
 * there once the page mounts. It stays in the page as the fallback — for a
 * visitor without JavaScript, or whose scripts never finish loading — and is
 * hidden only once the menu has actually rendered its replacement, which the
 * header marks with `data-language-menu` on `<html>` (see globals.css).
 */
export function LanguageSwitch({ label, links }: LanguageSwitchProps) {
  if (links.length === 0) return null;

  return (
    <nav
      aria-label={label}
      className="language-switch-fallback mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm"
    >
      <LanguageLinksRegistrar links={links} />
      <span className="font-medium text-muted">{label}:</span>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {links.map((language) => {
          const noteId = language.note
            ? `language-switch-note-${language.locale}`
            : undefined;

          return (
            <li key={language.locale} className="relative">
              <Link
                href={language.href}
                hrefLang={language.locale}
                lang={language.locale}
                aria-describedby={noteId}
                className="inline-flex rounded-full border border-border-control px-3 py-1 text-muted transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {language.label}
              </Link>
              {language.note && (
                <span id={noteId} className="sr-only">
                  {" "}
                  ({language.note})
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
