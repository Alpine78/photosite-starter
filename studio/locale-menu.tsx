import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckmarkIcon } from "@sanity/icons/Checkmark";
import { TranslateIcon } from "@sanity/icons/Translate";
import { Button } from "@sanity/ui";
import { Menu, MenuButton, MenuItem } from "@sanity/ui/menu";
import { useToast } from "@sanity/ui/toast";

/** The SDK's locale definition, reduced to what the menu shows. */
export type InterfaceLocale = { readonly id: string; readonly title: string };

export function localeMenuCopy(locale: string) {
  const finnish = new Intl.Locale(locale).language === "fi";
  return {
    label: finnish ? "Käyttöliittymän kieli" : "Interface language",
    failed: finnish ? "Kielen vaihtaminen epäonnistui. Yritä uudelleen." : "Unable to change the language. Try again.",
  };
}

/**
 * Each language in its own words ("Suomi", "English"), so a reader finds theirs whatever
 * the current interface language is. Regional variants of one language keep their region.
 */
export function interfaceLanguageNames(locales: readonly InterfaceLocale[]): Map<string, string> {
  const languageOf = (id: string) => { try { return new Intl.Locale(id).language; } catch { return id; } };
  const shared = (id: string) => locales.filter((locale) => languageOf(locale.id) === languageOf(id)).length > 1;
  return new Map(locales.map((locale) => {
    try {
      const code = shared(locale.id) ? locale.id : languageOf(locale.id);
      const name = new Intl.DisplayNames([locale.id], { type: "language" }).of(code);
      if (name && name !== code) return [locale.id, name.charAt(0).toLocaleUpperCase(locale.id) + name.slice(1)];
    } catch { /* an unknown tag keeps the SDK's own title */ }
    return [locale.id, locale.title];
  }));
}

/** Screen readers and spelling follow the interface language, not the browser default. */
export function useDocumentLanguage(locale: string) {
  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = locale;
    return () => { document.documentElement.lang = previous; };
  }, [locale]);
}

type LocaleSwitch = {
  currentLocale: string;
  locales: readonly InterfaceLocale[];
  changing: boolean;
  select(locale: string): void;
};

const LocaleSwitchContext = createContext<LocaleSwitch | null>(null);

/**
 * One pending change for the whole navbar: the topbar and the narrow-screen drawer each
 * mount a menu, and neither may start a second request while the first is loading.
 */
export function LocaleSwitchProvider({ currentLocale, locales, changeLocale, children }: {
  currentLocale: string;
  locales: readonly InterfaceLocale[];
  changeLocale(locale: string): Promise<void>;
  children: ReactNode;
}) {
  const toast = useToast();
  const [changing, setChanging] = useState(false);
  const pending = useRef(false);
  const select = useCallback((locale: string) => {
    if (pending.current || locale === currentLocale) return;
    pending.current = true;
    setChanging(true);
    void (async () => {
      try {
        // The SDK owns language loading and its existing per-project preference store.
        await changeLocale(locale);
      } catch {
        toast.push({ id: "interface-language-failed", status: "error", closable: true, title: localeMenuCopy(currentLocale).failed });
      } finally {
        pending.current = false;
        setChanging(false);
      }
    })();
  }, [changeLocale, currentLocale, toast]);
  const value = useMemo(() => ({ currentLocale, locales, changing, select }), [currentLocale, locales, changing, select]);
  return <LocaleSwitchContext.Provider value={value}>{children}</LocaleSwitchContext.Provider>;
}

/** Compact interface-language menu for the navbar row; renders nothing for a single language. */
export function LocaleMenu() {
  const state = useContext(LocaleSwitchContext);
  const id = useId();
  const names = useMemo(() => interfaceLanguageNames(state?.locales ?? []), [state?.locales]);
  if (!state || state.locales.length < 2) return null;
  const copy = localeMenuCopy(state.currentLocale);
  const current = names.get(state.currentLocale) ?? state.currentLocale;
  return (
    <MenuButton
      id={`interface-language${id}`}
      button={<Button mode="bleed" fontSize={1} padding={2} icon={TranslateIcon} text={current}
        aria-label={`${copy.label}: ${current}`} disabled={state.changing} />}
      menu={(
        <Menu aria-label={copy.label}>
          {state.locales.map((locale) => {
            const selected = locale.id === state.currentLocale;
            return (
              <MenuItem key={locale.id} role="menuitemradio" aria-checked={selected} lang={locale.id}
                text={names.get(locale.id)} iconRight={selected ? CheckmarkIcon : undefined} pressed={selected}
                onClick={() => { state.select(locale.id); }} />
            );
          })}
        </Menu>
      )}
      popover={{ portal: true, placement: "bottom-end" }}
    />
  );
}
