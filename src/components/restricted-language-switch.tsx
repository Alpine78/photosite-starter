"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { LanguageLink } from "./language-switch";
import { LanguageLinksRegistrar } from "./language-links-registrar";
import { selectionFragment } from "@/lib/proof-selection-link";

/** Stable per link list, so the registrar republishes only when the links change. */
const menuLinkCache = new WeakMap<readonly LanguageLink[], readonly LanguageLink[]>();
function menuLinks(links: readonly LanguageLink[]): readonly LanguageLink[] {
  let cached = menuLinkCache.get(links);
  if (cached === undefined) {
    cached = links.map((link) => ({ ...link, documentNavigation: true as const }));
    menuLinkCache.set(links, cached);
  }
  return cached;
}

const subscribeToNothing = () => () => {};
const subscribeToUrl = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  window.addEventListener("pageshow", listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("pageshow", listener);
  };
};

/** Plain document navigation; conservatively warn after an edit until reload. */
export function RestrictedLanguageSwitch({ label, links, warning, requireCleanUrl = false, keepSelectionKey = false, inSiteMenu = false }: {
  readonly label: string;
  readonly links: readonly LanguageLink[];
  readonly warning: string;
  readonly requireCleanUrl?: boolean;
  /** A proof page carries its validated `#select=` key to the same gallery in another language. */
  readonly keepSelectionKey?: boolean;
  /** Also publish the links to the site header's language menu (AB#435); see `RestrictedPageLanguages`. */
  readonly inSiteMenu?: boolean;
}) {
  const fragment = useSyncExternalStore(
    keepSelectionKey ? subscribeToUrl : subscribeToNothing,
    () => keepSelectionKey ? selectionFragment(window.location.hash) : "",
    () => "",
  );
  const clean = useSyncExternalStore(
    requireCleanUrl ? subscribeToUrl : subscribeToNothing,
    () => !requireCleanUrl || window.location.hash === "",
    () => !requireCleanUrl,
  );
  const edited = useRef(false);
  useEffect(() => {
    const markEdited = () => { edited.current = true; };
    document.addEventListener("input", markEdited, true);
    document.addEventListener("change", markEdited, true);
    return () => {
      document.removeEventListener("input", markEdited, true);
      document.removeEventListener("change", markEdited, true);
    };
  }, []);
  if (links.length === 0 || !clean) return null;
  return (
    <nav aria-label={label} className={`my-4 text-sm${inSiteMenu ? " language-switch-fallback" : ""}`}>
      {inSiteMenu && <LanguageLinksRegistrar links={menuLinks(links)} />}
      <ul className="flex flex-wrap gap-4">
        {links.map((link) => (
          <li key={link.locale}>
            <a href={`${link.href}${fragment}`} lang={link.locale} hrefLang={link.locale}
              onClick={(event) => {
                if (edited.current && !window.confirm(warning)) event.preventDefault();
              }}
              className="rounded-sm underline text-muted focus-visible:outline-2 focus-visible:outline-focus">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
