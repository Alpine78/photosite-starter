import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { build } from "vite";
import { test, expect } from "./support/fixtures";
import type { LanguageChoiceFixtureOptions, LocaleMenuFixtureOptions, PathSegmentFixtureOptions, TechnicalFieldFixtureOptions, finishChange, mount, mountLanguageChoice, mountPathSegment, mountTechnicalField, state } from "../studio/test-support/language-controls-browser";

declare global {
  interface Window { LanguageControlsFixture: { mount: typeof mount; mountLanguageChoice: typeof mountLanguageChoice; mountPathSegment: typeof mountPathSegment; mountTechnicalField: typeof mountTechnicalField; finishChange: typeof finishChange; state: typeof state } }
}
const studioRequire = createRequire(resolve("studio/package.json"));
// Inside a `sui-` element, as every form and dialog is in the Studio: the installed reset applies only there.
const reset = readFileSync(resolve(dirname(studioRequire.resolve("ui5/package.json")), "src/css/global/reset.css"), "utf8");
const uiStyles = readFileSync(resolve(dirname(studioRequire.resolve("@sanity/ui/package.json")), "dist/styles.css"), "utf8");
let script: string;
test.beforeAll(async () => {
  // Library mode leaves process.env in the bundle; development React reports markup errors to the console.
  const result = await build({ configFile: false, logLevel: "error", define: { "process.env.NODE_ENV": JSON.stringify("development") }, build: { write: false,
    lib: { entry: resolve("studio/test-support/language-controls-browser.tsx"), name: "LanguageControlsFixture", formats: ["iife"] },
  } });
  const outputs = Array.isArray(result) ? result : [result];
  script = outputs.flatMap((output) => "output" in output ? output.output : []).filter((entry) => entry.type === "chunk").map((entry) => entry.code).join("\n");
});
const consoleErrors = new WeakMap<object, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  // No navigation, remote font or locale bundle is contacted.
  await page.route("**/*", (route) => route.abort());
  await page.setContent(`<html lang="und"><head><style>${reset}${uiStyles}</style></head><body class="sui-Box"><div id="fixture"></div></body></html>`);
  await page.addScriptTag({ content: script });
  consoleErrors.set(page, errors);
});
test.afterEach(async ({ page, externalRequests }) => { expect(consoleErrors.get(page)).toEqual([]); expect(externalRequests).toEqual([]); });

function mountFixture(page: Page, options: LocaleMenuFixtureOptions) {
  return page.evaluate((value) => window.LanguageControlsFixture.mount(value), options);
}
const fixtureState = (page: Page) => page.evaluate(() => window.LanguageControlsFixture.state());
const topbarButton = (page: Page, name: string) => page.getByTestId("topbar").getByRole("button", { name, exact: true });

for (const [locale, label, current, other] of [
  ["fi-FI", "Käyttöliittymän kieli", "Suomi", "English"],
  ["en-US", "Interface language", "English", "Suomi"],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`the interface language menu is labelled, focusable and keyboard operable ${locale} ${scheme}`, async ({ page }) => {
      await mountFixture(page, { locale, scheme });
      const button = topbarButton(page, `${label}: ${current}`);
      await expect(button).toHaveText(current);
      await expect.poll(async () => (await fixtureState(page)).lang).toBe(locale);
      const rest = await button.evaluate((node) => getComputedStyle(node).boxShadow);
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await expect.poll(() => button.evaluate((node) => getComputedStyle(node).boxShadow)).not.toBe(rest);

      await page.keyboard.press("Enter");
      const menu = page.getByRole("menu", { name: label });
      await expect(menu).toBeVisible();
      await expect(menu.getByRole("menuitemradio", { name: current })).toHaveAttribute("aria-checked", "true");
      await expect(menu.getByRole("menuitemradio", { name: other })).toHaveAttribute("aria-checked", "false");
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(button).toBeFocused();
      expect((await fixtureState(page)).requests).toEqual([]);
    });
  }
}

test("a language change runs once across both menus and updates the interface", async ({ page }) => {
  await mountFixture(page, { locale: "fi-FI", scheme: "light" });
  await topbarButton(page, "Käyttöliittymän kieli: Suomi").click();
  await page.getByRole("menuitemradio", { name: "Suomi" }).click();
  expect((await fixtureState(page)).requests).toEqual([]);

  await topbarButton(page, "Käyttöliittymän kieli: Suomi").click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect.poll(async () => (await fixtureState(page)).requests).toEqual(["en-US"]);
  // Both the topbar and the drawer menu are disabled while the one request is pending.
  await expect(topbarButton(page, "Käyttöliittymän kieli: Suomi")).toBeDisabled();
  await expect(page.getByTestId("drawer").getByRole("button", { name: "Käyttöliittymän kieli: Suomi", exact: true })).toBeDisabled();

  await page.evaluate(() => window.LanguageControlsFixture.finishChange("resolve"));
  const english = topbarButton(page, "Interface language: English");
  await expect(english).toBeEnabled();
  await expect.poll(async () => (await fixtureState(page)).lang).toBe("en-US");
  await english.click();
  await expect(page.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "true");
});

test("a failed change is announced and can be retried", async ({ page }) => {
  await mountFixture(page, { locale: "fi-FI", scheme: "dark" });
  const button = topbarButton(page, "Käyttöliittymän kieli: Suomi");
  await button.click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await page.evaluate(() => window.LanguageControlsFixture.finishChange("reject"));
  await expect(page.getByRole("alert")).toContainText("Kielen vaihtaminen epäonnistui. Yritä uudelleen.");
  await expect(button).toBeEnabled();
  expect((await fixtureState(page)).lang).toBe("fi-FI");

  await button.click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect.poll(async () => (await fixtureState(page)).requests).toEqual(["en-US", "en-US"]);
});

const mountChoice = (page: Page, options: LanguageChoiceFixtureOptions) =>
  page.evaluate((value) => window.LanguageControlsFixture.mountLanguageChoice(value), options);

for (const [interfaceLocale, label, finnish, english] of [["fi-FI", "Kieli", "Suomi", "Englanti"], ["en-US", "Language", "Finnish", "English"]] as const) {
  test(`the document language is a keyboard choice named in the interface language ${interfaceLocale}`, async ({ page }) => {
    await mountChoice(page, { interfaceLocale, scheme: interfaceLocale === "fi-FI" ? "light" : "dark", value: "fi", readOnly: false });
    const group = page.getByRole("radiogroup", { name: label });
    await expect(group).toHaveAttribute("aria-describedby", "language-help");
    await expect(group.getByRole("radio")).toHaveCount(2);
    await expect(group.getByRole("radio", { name: finnish })).toBeChecked();
    await group.getByRole("radio", { name: finnish }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(group.getByRole("radio", { name: english })).toBeChecked();
    await expect.poll(async () => (await fixtureState(page)).chosen).toEqual(["en"]);
  });
}

test("a stored language outside the configuration stays visible and selected", async ({ page }) => {
  await mountChoice(page, { interfaceLocale: "en-US", scheme: "light", value: "sv", readOnly: false });
  const group = page.getByRole("radiogroup", { name: "Language" });
  await expect(group.getByRole("radio")).toHaveCount(3);
  await expect(group.getByRole("radio", { name: "Swedish (sv)" })).toBeChecked();
  expect((await fixtureState(page)).chosen).toEqual([]);
});

test("a read-only document language cannot be changed", async ({ page }) => {
  await mountChoice(page, { interfaceLocale: "fi-FI", scheme: "light", value: "en", readOnly: true });
  const radios = page.getByRole("radiogroup", { name: "Kieli" }).getByRole("radio");
  for (const radio of await radios.all()) await expect(radio).toBeDisabled();
  await expect(page.getByRole("radio", { name: "Englanti" })).toBeChecked();
});

const mountSegment = (page: Page, options: PathSegmentFixtureOptions) =>
  page.evaluate((value) => window.LanguageControlsFixture.mountPathSegment(value), options);

for (const [locale, field, label] of [["fi-FI", "Tunnisteosa", "Luo otsikosta"], ["en-US", "Path segment", "Generate from title"]] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`the path segment is generated from the title only when the button is pressed ${locale} ${scheme}`, async ({ page }) => {
      await mountSegment(page, { locale, scheme, title: "Äänekosken syysvärit", readOnly: false });
      const input = page.getByLabel(field, { exact: true });
      const button = page.getByRole("button", { name: label, exact: true });
      await expect(input).toHaveValue("");
      expect((await fixtureState(page)).generated).toEqual([]);

      await input.focus();
      const rest = await button.evaluate((node) => getComputedStyle(node).boxShadow);
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await expect.poll(() => button.evaluate((node) => getComputedStyle(node).boxShadow)).not.toBe(rest);
      await page.keyboard.press("Enter");
      await expect(input).toHaveValue("aanekosken-syysvarit");
      await expect.poll(async () => (await fixtureState(page)).generated).toEqual(["aanekosken-syysvarit"]);
      // Nothing left to generate: the value already matches the title.
      await expect(button).toBeDisabled();
    });
  }
}

test("a hand-edited path segment can be regenerated, and a read-only one cannot", async ({ page }) => {
  await mountSegment(page, { locale: "en-US", scheme: "light", title: "Coastal light", value: "coast", readOnly: false });
  const button = page.getByRole("button", { name: "Generate from title", exact: true });
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.getByLabel("Path segment", { exact: true })).toHaveValue("coastal-light");

  await mountSegment(page, { locale: "fi-FI", scheme: "dark", title: "Rannikko", value: "vanha", readOnly: true });
  await expect(page.getByRole("button", { name: "Luo otsikosta", exact: true })).toBeDisabled();
  await expect(page.getByLabel("Tunnisteosa", { exact: true })).toHaveValue("vanha");
});

const mountTechnical = (page: Page, options: TechnicalFieldFixtureOptions) =>
  page.evaluate((value) => window.LanguageControlsFixture.mountTechnicalField(value), options);

for (const [locale, title, show, hide] of [
  ["fi-FI", "Kuvasijoituksen pysyvä tunniste", "Näytä", "Piilota"],
  ["en-US", "Image occurrence identifier", "Show", "Hide"],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`a published technical identifier is a compact row that opens from the keyboard ${locale} ${scheme}`, async ({ page }) => {
      await mountTechnical(page, { locale, scheme });
      const input = page.getByLabel(title, { exact: true });
      await expect(page.getByText(title, { exact: true })).toBeVisible();
      await expect(input).toHaveCount(0);

      const button = page.getByRole("button", { name: `${show}: ${title}`, exact: true });
      await expect(button).toHaveAttribute("aria-expanded", "false");
      const rest = await button.evaluate((node) => getComputedStyle(node).boxShadow);
      await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await expect.poll(() => button.evaluate((node) => getComputedStyle(node).boxShadow)).not.toBe(rest);

      await page.keyboard.press("Enter");
      const hideButton = page.getByRole("button", { name: `${hide}: ${title}`, exact: true });
      await expect(hideButton).toHaveAttribute("aria-expanded", "true");
      await expect(hideButton).toBeFocused();
      await expect(input).toHaveValue("synthetic-placement-1");
      const panel = await hideButton.getAttribute("aria-controls");
      await expect(page.locator(`[id="${panel}"]`)).toContainText(title);

      await page.keyboard.press("Enter");
      await expect(page.getByRole("button", { name: `${show}: ${title}`, exact: true })).toBeFocused();
      await expect(input).toHaveCount(0);
    });
  }
}
