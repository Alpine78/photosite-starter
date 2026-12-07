import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Card, Flex, Stack, Text, ThemeProvider, studioTheme } from "@sanity/ui";
import { ToastProvider } from "@sanity/ui/toast";
import { LocaleMenu, LocaleSwitchProvider, useDocumentLanguage } from "../locale-menu";
import { LanguageChoice } from "../language-choice-input";

export type LocaleMenuFixtureOptions = { locale: string; scheme: "light" | "dark" };
// Synthetic SDK locales; the injected change function never loads a bundle or stores a preference.
const locales = [{ id: "en-US", title: "English (US)" }, { id: "fi-FI", title: "Finnish" }];
let root: Root | undefined;
let settle: { resolve(): void; reject(): void } | undefined;
let requests: string[] = [];
let chosen: string[] = [];

/** Stands in for the navbar: one shared switch, a topbar menu and a drawer menu. */
function Navbar({ initial }: { initial: string }) {
  const [current, setCurrent] = useState(initial);
  useDocumentLanguage(current);
  const changeLocale = (locale: string) => {
    requests.push(locale);
    return new Promise<void>((resolve, reject) => {
      settle = { resolve() { setCurrent(locale); resolve(); }, reject() { reject(new Error("Synthetic failure")); } };
    });
  };
  return (
    <LocaleSwitchProvider currentLocale={current} locales={locales} changeLocale={changeLocale}>
      <Card padding={2} data-testid="topbar"><Flex align="center" gap={1}><Text size={1}>Tools</Text><LocaleMenu /></Flex></Card>
      <Card padding={2} data-testid="drawer"><Stack gap={2}><Text size={1}>Tools</Text><Flex><LocaleMenu /></Flex></Stack></Card>
    </LocaleSwitchProvider>
  );
}

export function mount(options: LocaleMenuFixtureOptions) {
  root?.unmount(); settle = undefined; requests = [];
  root = createRoot(document.getElementById("fixture")!);
  root.render(
    <ThemeProvider theme={studioTheme} scheme={options.scheme}>
      <ToastProvider><Navbar initial={options.locale} /></ToastProvider>
    </ThemeProvider>,
  );
}
export function finishChange(outcome: "resolve" | "reject") { settle?.[outcome](); settle = undefined; }
export function state() { return { requests: [...requests], chosen: [...chosen], lang: document.documentElement.lang }; }

export type LanguageChoiceFixtureOptions = { interfaceLocale: string; scheme: "light" | "dark"; value?: string; readOnly: boolean };
/** The document language field with synthetic configured languages; selections are recorded, not saved. */
function Field({ options }: { options: LanguageChoiceFixtureOptions }) {
  const [value, setValue] = useState(options.value);
  return (
    <Card padding={3}>
      <Stack gap={2}>
        <Text size={1} id="language-help">Synthetic help</Text>
        <LanguageChoice label={options.interfaceLocale.startsWith("fi") ? "Kieli" : "Language"} value={value}
          languages={["fi", "en"]} interfaceLocale={options.interfaceLocale} readOnly={options.readOnly} describedBy="language-help"
          inputId="language-input" onSelect={(language) => { chosen.push(language); setValue(language); }} />
      </Stack>
    </Card>
  );
}
export function mountLanguageChoice(options: LanguageChoiceFixtureOptions) {
  root?.unmount(); chosen = [];
  root = createRoot(document.getElementById("fixture")!);
  root.render(<ThemeProvider theme={studioTheme} scheme={options.scheme}><Field options={options} /></ThemeProvider>);
}
