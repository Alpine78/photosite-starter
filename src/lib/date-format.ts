const dateFormatOptions: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
};

/** Formats authored dates consistently in the deployment's configured locale. */
export function formatDate(value: string | Date, locale: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, dateFormatOptions).format(date);
}

/** A calendar date (`YYYY-MM-DD`) in short numeric form, such as "12.6.2027" in Finnish. */
export function formatCalendarDate(value: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

/** An exact page cutoff, always UTC; the caller labels the timezone explicitly. */
export function formatUtcDateTime(value: string | Date, locale: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
    ...(date.getUTCMilliseconds() ? { fractionalSecondDigits: 3 as const } : {}),
    timeZone: "UTC",
  }).format(date);
}

/**
 * An exact instant, such as a client gallery deadline, as a short local date and
 * minute in the deployment's configured zone (AB#435): "22.6.2027 klo 22.34" in
 * Finnish. The page shows no zone name; the zone is the deployment's own choice.
 */
export function formatInstantInZone(value: string | Date, locale: string, timeZone: string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit", timeZone,
  }).format(date);
}
