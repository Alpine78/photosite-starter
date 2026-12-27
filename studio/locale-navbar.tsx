import { Flex, Stack } from "@sanity/ui";
import type { NavbarProps, ToolMenuProps } from "sanity";
import { useCurrentLocale } from "sanity/i18n";
import { useLocale } from "sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy";
import { LocaleMenu, LocaleSwitchProvider, useDocumentLanguage } from "./locale-menu";

/**
 * Sanity 7.1.0 disables its built-in locale menu. Keep this bridge version-pinned.
 * The navbar owns the shared switch state; the menu itself sits in the tool menu, so it
 * shares the navbar row on wide screens and moves into the drawer with the tools.
 */
export function LocaleNavbar(props: NavbarProps) {
  // Exported by the pinned SDK, but marked internal upstream. Recheck on SDK upgrades.
  const { currentLocale, locales, changeLocale } = useLocale();
  useDocumentLanguage(currentLocale.id);

  return (
    <LocaleSwitchProvider currentLocale={currentLocale.id} locales={locales} changeLocale={changeLocale}>
      {props.renderDefault(props)}
    </LocaleSwitchProvider>
  );
}

/** Default tool titles are static upstream; retain its menu behavior and tool identities. */
export function LocaleToolMenu(props: ToolMenuProps) {
  const finnish = useCurrentLocale().id === "fi-FI";
  const tools = props.tools.map((tool) => {
    if (tool.name === "structure" && tool.title === "Structure") return { ...tool, title: finnish ? "Rakenne" : "Structure" };
    if (tool.name === "releases" && tool.title === "Releases") return { ...tool, title: finnish ? "Julkaisut" : "Releases" };
    if (tool.name === "keyword-review") return { ...tool, title: finnish ? "Avainsanojen tarkistus" : "Keyword review" };
    return tool;
  });
  const menu = props.renderDefault({ ...props, tools });
  return props.context === "topbar"
    ? <Flex align="center" gap={1}>{menu}<LocaleMenu /></Flex>
    : <Stack gap={2}>{menu}<Flex paddingX={2}><LocaleMenu /></Flex></Stack>;
}
