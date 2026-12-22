"use client";

import type { ReactNode } from "react";

/**
 * A link to a closed `<details>` on the same page that also opens it (AB#435).
 *
 * A fragment link alone moves to the summary but does not open the disclosure in
 * every browser. Without JavaScript it still moves there, and the summary opens it.
 */
export function ClientGalleryDetailsLink({ detailsId, children }: { readonly detailsId: string; readonly children: ReactNode }) {
  return (
    <a
      href={`#${detailsId}`}
      className="rounded-sm underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      onClick={(event) => {
        const details = document.getElementById(detailsId);
        if (!(details instanceof HTMLDetailsElement)) return;
        event.preventDefault();
        details.open = true;
        const summary = details.querySelector("summary");
        details.scrollIntoView({ block: "start" });
        summary?.focus({ preventScroll: true });
      }}
    >
      {children}
    </a>
  );
}
