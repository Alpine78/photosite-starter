import { describe, expect, it } from "vitest";

import { formatCalendarDate, formatDate, formatInstantInZone, formatUtcDateTime } from "@/lib/date-format";

describe("formatDate", () => {
  it("uses the provided locale", () => {
    expect(formatDate("2026-01-15", "en-GB")).toBe("15 January 2026");
    expect(formatDate("2026-01-15", "fi-FI")).toBe("15. tammikuuta 2026");
  });
});

describe("exact UTC page deadlines", () => {
  it("keeps date, seconds and fractional precision independent of the host timezone", () => {
    const previous = process.env.TZ;
    try {
      for (const zone of ["Pacific/Honolulu", "Europe/Helsinki"]) {
        process.env.TZ = zone;
        expect(formatUtcDateTime("2027-01-01T00:15:05Z", "en-GB")).toBe("1 January 2027 at 00:15:05");
        expect(formatUtcDateTime("2100-01-02T03:04:05.123Z", "fi")).toBe("2. tammikuuta 2100 klo 03.04.05,123");
      }
    } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
  });
});

describe("instants in the deployment time zone (AB#435)", () => {
  it("shows the local date and minute, including across midnight UTC and both offsets", () => {
    const previous = process.env.TZ;
    try {
      for (const zone of ["Pacific/Honolulu", "UTC"]) {
        process.env.TZ = zone;
        expect(formatInstantInZone("2027-06-22T19:34:00Z", "fi", "Europe/Helsinki")).toBe("22.6.2027 klo 22.34");
        // Summer time (+3) and winter time (+2), each crossing midnight UTC.
        expect(formatInstantInZone("2027-06-22T22:30:00Z", "fi", "Europe/Helsinki")).toBe("23.6.2027 klo 1.30");
        expect(formatInstantInZone("2027-01-15T22:30:00Z", "fi", "Europe/Helsinki")).toBe("16.1.2027 klo 0.30");
        expect(formatInstantInZone("2027-06-22T19:34:00Z", "en-GB", "Europe/Helsinki")).toBe("22/06/2027, 22:34");
        expect(formatInstantInZone("2027-06-22T19:34:00Z", "en-GB", "UTC")).toBe("22/06/2027, 19:34");
        // The hour is the locale's own numeric form: no padding before ten.
        expect(formatInstantInZone("2100-01-02T03:04:05.123Z", "fi", "Europe/Helsinki")).toBe("2.1.2100 klo 5.04");
        expect(formatInstantInZone("2100-01-02T03:04:05.123Z", "en-GB", "Europe/Helsinki")).toBe("02/01/2100, 5:04");
      }
    } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
  });
});

describe("formatCalendarDate", () => {
  it("keeps the calendar day whatever zone the browser is in", () => {
    const previous = process.env.TZ;
    try {
      for (const zone of ["Pacific/Honolulu", "Pacific/Kiritimati"]) {
        process.env.TZ = zone;
        expect(formatCalendarDate("2027-06-12", "fi")).toBe("12.6.2027");
        expect(formatCalendarDate("2027-06-12", "en-GB")).toBe("12/06/2027");
      }
    } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
  });
});
