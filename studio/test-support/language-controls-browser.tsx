import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Card, Flex, Stack, Text, TextInput, ThemeProvider, studioTheme } from "@sanity/ui";
import { ToastProvider } from "@sanity/ui/toast";
import { LocaleMenu, LocaleSwitchProvider, useDocumentLanguage } from "../locale-menu";
import { LanguageChoice } from "../language-choice-input";
import { generateState, pathSegmentCopy } from "../path-segment";
import { PathSegmentGenerate } from "../path-segment-button";
import { technicalFieldCopy } from "../technical-field";
import { TechnicalFieldDisclosure } from "../technical-field-disclosure";

export type LocaleMenuFixtureOptions = { locale: string; scheme: "light" | "dark" };
// Synthetic SDK locales; the injected change function never loads a bundle or stores a preference.
const locales = [{ id: "en-US", title: "English (US)" }, { id: "fi-FI", title: "Finnish" }];
let root: Root | undefined;
let settle: { resolve(): void; reject(): void } | undefined;
let requests: string[] = [];
let chosen: string[] = [];
let generated: string[] = [];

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
export function state() { return { requests: [...requests], chosen: [...chosen], generated: [...generated], lang: document.documentElement.lang }; }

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

export type PathSegmentFixtureOptions = { locale: string; scheme: "light" | "dark"; title: string; value?: string; readOnly: boolean };
/** An unpublished article's path segment with the Studio's own button; generated values are recorded, not saved. */
function PathSegment({ options }: { options: PathSegmentFixtureOptions }) {
  const [value, setValue] = useState(options.value);
  const state = generateState({ value, sourceText: options.title, readOnly: options.readOnly, fixedOncePublished: true, publication: "unpublished" });
  return (
    <Card padding={3} style={{ maxWidth: "22rem" }}>
      <Stack gap={2}>
        <Text size={1} as="label" htmlFor="path-segment">{options.locale.startsWith("fi") ? "Tunnisteosa" : "Path segment"}</Text>
        <PathSegmentGenerate label={pathSegmentCopy(options.locale, "title")} disabled={state.disabled}
          onGenerate={() => { generated.push(state.generated); setValue(state.generated); }}>
          <TextInput id="path-segment" value={value ?? ""} readOnly={options.readOnly} onChange={(event) => { setValue(event.currentTarget.value); }} />
        </PathSegmentGenerate>
      </Stack>
    </Card>
  );
}
export function mountPathSegment(options: PathSegmentFixtureOptions) {
  root?.unmount(); generated = [];
  root = createRoot(document.getElementById("fixture")!);
  root.render(<ThemeProvider theme={studioTheme} scheme={options.scheme}><PathSegment options={options} /></ThemeProvider>);
}

export type TechnicalFieldFixtureOptions = { locale: string; scheme: "light" | "dark" };
/** A published, unchanged placement identifier with a synthetic value; nothing is saved. */
function Technical({ options }: { options: TechnicalFieldFixtureOptions }) {
  const [open, setOpen] = useState(false);
  const copy = technicalFieldCopy(options.locale, "identifier");
  const title = options.locale.startsWith("fi") ? "Kuvasijoituksen pysyvä tunniste" : "Image occurrence identifier";
  return (
    <Card padding={3} style={{ maxWidth: "22rem" }}>
      <TechnicalFieldDisclosure title={title} note={copy.note} showLabel={copy.show} hideLabel={copy.hide}
        open={open} canHide onToggle={() => { setOpen((value) => !value); }}>
        <Stack gap={2}>
          <Text size={1} as="label" htmlFor="technical-input">{title}</Text>
          <TextInput id="technical-input" value="synthetic-placement-1" readOnly />
        </Stack>
      </TechnicalFieldDisclosure>
    </Card>
  );
}
export function mountTechnicalField(options: TechnicalFieldFixtureOptions) {
  root?.unmount();
  root = createRoot(document.getElementById("fixture")!);
  root.render(<ThemeProvider theme={studioTheme} scheme={options.scheme}><Technical options={options} /></ThemeProvider>);
}
