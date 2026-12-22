import type { PluralLabel } from "@/lib/deployment-config";

/** Fills `{name}`-style placeholders; replacer functions keep `$&` in values literal. */
export function fillClientGalleryLabel(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-z]+)\}/gu, (whole, key: string) => values[key] ?? whole);
}

/** The plural form for `count` in `locale`, with `{count}` filled. */
export function pluralClientGalleryLabel(label: PluralLabel, count: number, locale: string): string {
  const form = new Intl.PluralRules(locale).select(count) === "one" ? label.one : label.other;
  return fillClientGalleryLabel(form, { count: String(count) });
}

/**
 * Splits a template around one placeholder so the caller can put an element (a
 * link, a `<time>`) in its place: "Kuvannut {name}" -> ["Kuvannut ", ""].
 */
export function splitClientGalleryLabel(template: string, key: string): readonly [string, string] {
  const marker = `{${key}}`;
  const at = template.indexOf(marker);
  return at === -1 ? [template, ""] : [template.slice(0, at), template.slice(at + marker.length)];
}

// Binary units, as operating systems count file sizes (owner decision, AB#435).
const MEGABYTE = 1024 * 1024;
const GIGABYTE = 1024 * MEGABYTE;

/**
 * A download size in binary megabytes or gigabytes (1 MB = 1024 × 1024 bytes, AB#435),
 * labelled "MB"/"GB" in every language as the owner asked, with the locale's own number
 * format. A package is at least "0,1 MB", and a size that would round to 1000 MB or more
 * is shown in GB.
 */
export function formatDownloadSize(bytes: number, locale: string): string {
  const number = (value: number, digits: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  const megabytes = Math.max(bytes / MEGABYTE, 0.1);
  const megabyteDigits = megabytes < 10 ? 1 : 0;
  const roundedMegabytes = Number(megabytes.toFixed(megabyteDigits));
  if (bytes < GIGABYTE && roundedMegabytes < 1000) return `${number(roundedMegabytes, megabyteDigits)} MB`;
  const gigabytes = bytes / GIGABYTE;
  return `${number(gigabytes, gigabytes < 10 ? 1 : 0)} GB`;
}

/** A mailbox such as `a#b@example.test` stays one address: `#`, `?` and `%` are URI delimiters in `mailto:`. */
export function mailtoHref(email: string): string {
  const at = email.lastIndexOf("@");
  return `mailto:${encodeURIComponent(email.slice(0, at))}${email.slice(at)}`;
}
