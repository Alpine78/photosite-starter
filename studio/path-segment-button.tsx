import type { ReactNode } from "react";
import { Box, Button, Flex } from "@sanity/ui";

export type PathSegmentGenerateProps = {
  /** The field's own text input, rendered by Sanity. */
  children: ReactNode;
  label: string;
  disabled: boolean;
  onGenerate(): void;
};

/** The text input with a generate button beside it; presentational, no SDK import. */
export function PathSegmentGenerate({ children, label, disabled, onGenerate }: PathSegmentGenerateProps) {
  return (
    <Flex gap={2} align="flex-start" wrap="wrap">
      <Box flex={1} style={{ minWidth: "12rem" }}>{children}</Box>
      <Button type="button" mode="ghost" text={label} disabled={disabled} onClick={onGenerate} />
    </Flex>
  );
}
