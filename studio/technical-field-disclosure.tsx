import { useId, type ReactNode } from "react";
import { Box, Button, Flex, Stack, Text } from "@sanity/ui";

export type TechnicalFieldDisclosureProps = {
  /** The field's translated title, shown while closed and named in the button. */
  title: string;
  note: string;
  showLabel: string;
  hideLabel: string;
  open: boolean;
  /** False while the open field is focused or needs attention: it cannot be hidden then. */
  canHide: boolean;
  onToggle(): void;
  /** Sanity's own field, rendered only while open. */
  children: ReactNode;
};

/**
 * A compact row with a show/hide button. The note describes the unchanged value, so it and
 * the button are left out while the open field is focused or needs attention: the field's
 * own help and validation speak then. Presentational, no SDK import.
 */
export function TechnicalFieldDisclosure({ title, note, showLabel, hideLabel, open, canHide, onToggle, children }: TechnicalFieldDisclosureProps) {
  const panel = useId();
  const label = open ? hideLabel : showLabel;
  return (
    <Stack gap={3}>
      <Flex align="center" gap={3} wrap="wrap">
        <Stack gap={2} flex={1} style={{ minWidth: "12rem" }}>
          {open ? null : <Text size={1} weight="medium">{title}</Text>}
          {canHide ? <Text size={1} muted>{note}</Text> : null}
        </Stack>
        {canHide ? (
          <Button type="button" mode="ghost" text={label} aria-label={`${label}: ${title}`}
            aria-expanded={open} aria-controls={panel} onClick={onToggle} />
        ) : null}
      </Flex>
      <Box id={panel} hidden={!open}>{open ? children : null}</Box>
    </Stack>
  );
}
