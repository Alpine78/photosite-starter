import type { Metadata } from "next";
import { RestrictedSiteRoot } from "@/components/site-root";
import { getBuiltInLabels } from "@/lib/deployment-config";
import { getRestrictedPageLocale } from "@/lib/restricted-page-locale-request";
import "../globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return { title: getBuiltInLabels(await getRestrictedPageLocale()).legacyGallery.title,
    robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/** Delivery and retained galleries sit inside the public site chrome (AB#435), without its measurement scripts. */
export default async function LegacyGalleryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RestrictedSiteRoot locale={await getRestrictedPageLocale()}>{children}</RestrictedSiteRoot>;
}
