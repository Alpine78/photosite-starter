import { useMemo } from "react";
import { definePlugin, useWorkspace, type LayoutProps } from "sanity";
import { useCurrentLocale } from "sanity/i18n";
import { WorkspaceProvider } from "sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy";
import { localizedSchema } from "./localized-schema";

/** Pinned SDK bridge: WorkspaceProvider is an internal export in 7.1.0. A workspace is one source since v7. */
export function LocalizedLayout(props: LayoutProps) {
  const workspace = useWorkspace();
  const { id } = useCurrentLocale();
  const localized = useMemo(() => ({ ...workspace, schema: localizedSchema(workspace.schema, id) }), [workspace, id]);
  return <WorkspaceProvider workspace={localized}>{props.renderDefault(props)}</WorkspaceProvider>;
}

export const localizedPresentation = definePlugin({
  name: "photosite-localized-presentation",
  studio: { components: { layout: LocalizedLayout } },
});
