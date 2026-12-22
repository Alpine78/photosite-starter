import { getBuiltInLabels } from "@/lib/deployment-config";
import { languageName } from "@/lib/language-fallback";
import { expect, test } from "./support/fixtures";
import { appUnderTestEnvironment, HARNESS_BASE_URL, PREFIXED_LOCALE } from "./support/harness-environment";
import { openLightbox, presentedImage } from "./support/lightbox";

const route = `/client-gallery/${"6".repeat(32)}`;
const finiteRoute = `/client-gallery/${"b".repeat(32)}`;
const fixtureDeadline = "2100-01-02T03:04:05.123Z";
const fixtureGalleryDate = "2024-02-29";
// The fixture deadline in the harness's Europe/Helsinki zone (UTC+2 in January).
const localDeadline = (finnish: boolean) => finnish ? "2.1.2100 klo 5.04" : "02/01/2100, 5:04";
/** Only the delivery photographs: the page also shows the photographer's portrait (AB#435). */
const galleryImages = (page: import("@playwright/test").Page) => page.getByRole("main").locator('button[aria-haspopup="dialog"] img');
const galleryOpeners = (page: import("@playwright/test").Page) => page.getByRole("main").locator('button[aria-haspopup="dialog"]');
for (const locale of [appUnderTestEnvironment.SITE_LOCALE, PREFIXED_LOCALE.prefix]) {
  const labels = getBuiltInLabels(locale), finnish = locale === "fi";
  const descriptionLead = finnish ? "Kuvia rannikolta." : "Photographs from the coast.";
  test(`new unlisted delivery ${locale} uses full frames, keyboard viewing and no delivery ZIP`, async ({ page, externalRequests }) => {
    const response = await page.goto(`${route}?locale=${locale}`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(finnish ? "Piilotettu toimitus" : "Unlisted delivery");
    await expect(page.locator("main time")).toHaveCount(0);
    await expect(page.getByText(descriptionLead, { exact: false })).toHaveCount(0);
    // AB#435: inside the public site chrome, with the design's header and notices.
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("main").getByText(labels.clientGallery.eyebrow, { exact: true })).toBeVisible();
    // No package: the count stands in for the caption, and no closing day is promised.
    await expect(page.getByText(labels.clientGallery.photoCount.other.replace("{count}", "2"), { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: labels.clientGallery.download })).toHaveCount(0);
    const sharing = page.locator("main details");
    await expect(sharing).not.toHaveAttribute("open");
    // The header sets this after hydration; until then the link is a plain fragment link.
    await expect(page.locator("html")).toHaveAttribute("data-language-menu", "");
    await page.getByRole("link", { name: labels.clientGallery.readMore }).click();
    await expect(sharing).toHaveAttribute("open", "");
    await expect(sharing).toContainText(labels.clientGallery.sharing.who);
    await expect(sharing).toContainText(labels.clientGallery.sharing.downloadWebOnly);
    await expect(sharing).toContainText(labels.clientGallery.sharing.closesIndefinite);
    await expect(sharing).not.toContainText(labels.legacyGallery.fileRetentionNotice);
    // The photographer section comes from site settings, never from the component.
    const photographer = page.getByRole("region", { name: /./ }).filter({ has: page.getByText(labels.clientGallery.photographer.eyebrow, { exact: true }) });
    await expect(photographer).toHaveCount(1);
    await expect(photographer.getByRole("link", { name: labels.clientGallery.photographer.services })).toBeVisible();
    const images = galleryImages(page); await expect(images).toHaveCount(2);
    for (const image of await images.all()) {
      await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
      await expect(image).toHaveAttribute("loading", "lazy"); await expect(image).not.toHaveAttribute("src", /_next\/image/);
      expect(await image.evaluate((node: HTMLImageElement) => Math.abs(node.width / node.height - node.naturalWidth / node.naturalHeight))).toBeLessThan(0.01);
      expect(await image.evaluate((node: HTMLImageElement) => node.width <= node.naturalWidth)).toBe(true);
    }
    const opener = galleryOpeners(page).first(), dialog = page.getByRole("dialog");
    await opener.focus(); await openLightbox(dialog, () => page.keyboard.press("Enter"));
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await presentedImage(dialog))?.alt).toBe(finnish ? "Geometrinen muotokuva" : "Geometric portrait");
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
    // The shared viewer returns to the last viewed photograph, also after navigation.
    await expect(galleryOpeners(page).nth(1)).toBeFocused();
    const html = await page.content();
    for (const internal of ["clientDeliveryGallery", "restricted\"", "SANITY_READ_TOKEN", "PRIVATE_GALLERY_S3"]) expect(html).not.toContain(internal);
    expect(externalRequests).toEqual([]);
  });
  test(`images without authored alternative text ${locale} are labelled by position (AB#433)`, async ({ page, externalRequests }) => {
    const response = await page.goto(`/client-gallery/${"f".repeat(32)}?locale=${locale}`);
    expect(response?.status()).toBe(200);
    const label = (position: number) => labels.clientGallery.imageLabel.replace("{n}", String(position)).replace("{total}", "2");
    const images = galleryImages(page); await expect(images).toHaveCount(2);
    await expect(images.nth(0)).toHaveAttribute("alt", label(1)); await expect(images.nth(1)).toHaveAttribute("alt", label(2));
    const opener = galleryOpeners(page).first(), dialog = page.getByRole("dialog");
    await opener.focus(); await openLightbox(dialog, () => page.keyboard.press("Enter"));
    await expect.poll(async () => (await presentedImage(dialog))?.alt).toBe(label(1));
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
    expect(externalRequests).toEqual([]);
  });
  test(`delivery images ${locale} sit in equal-height rows at native ratios (AB#434)`, async ({ page, externalRequests }) => {
    const mixedRoute = `/client-gallery/${"a".repeat(32)}?locale=${locale}`;
    for (const [width, expectedRowSizes] of [[1280, [4, 2]], [800, [3, 3]], [390, [1, 1, 1, 1, 1, 1]]] as const) {
      await page.setViewportSize({ width, height: 900 });
      expect((await page.goto(mixedRoute))?.status()).toBe(200);
      const images = galleryImages(page); await expect(images).toHaveCount(6);
      // Lazy images load only near the viewport: bring each in, and compare against the loaded file.
      for (const image of await images.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      const measure = async () => images.evaluateAll((nodes) => (nodes as HTMLImageElement[]).map((node) => {
        const box = node.getBoundingClientRect();
        return { x: box.x, y: box.y + window.scrollY, width: box.width, height: box.height,
          declared: Number(node.getAttribute("width")) / Number(node.getAttribute("height")),
          natural: node.naturalWidth / node.naturalHeight, naturalWidth: node.naturalWidth };
      }));
      // Wait for the layout the page itself settles into: the rows the engine must produce.
      let boxes: Awaited<ReturnType<typeof measure>> = [];
      await expect(async () => {
        boxes = await measure();
        const rows: (typeof boxes)[] = [];
        for (const box of boxes) { const row = rows.find((candidate) => Math.abs(candidate[0].y - box.y) <= 1); if (row) row.push(box); else rows.push([box]); }
        expect(rows.map((row) => row.length)).toEqual(expectedRowSizes);
        for (const row of rows) for (const box of row) expect(Math.abs(box.height - row[0].height)).toBeLessThan(1);
        // Side by side, left to right: a row whose horizontal offsets stopped applying would stack.
        for (const row of rows) for (let i = 1; i < row.length; i += 1) expect(row[i].x).toBeGreaterThanOrEqual(row[i - 1].x + row[i - 1].width - 0.5);
      }).toPass({ timeout: 10_000 });
      for (const box of boxes) {
        expect(Math.abs(box.declared - box.natural) / box.natural).toBeLessThan(0.01); // declared size is the file's own
        expect(Math.abs(box.width / box.height - box.natural) / box.natural).toBeLessThan(0.01); // never cropped or stretched
        expect(box.width).toBeLessThanOrEqual(box.naturalWidth + 0.5); // never upscaled
        expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5); // no horizontal overflow
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    expect(externalRequests).toEqual([]);
  });
  test(`whole delivery ZIP ${locale} downloads one complete native package`, async ({ page, externalRequests }) => {
    const response = await page.goto(`/client-gallery/${"d".repeat(32)}?locale=${locale}`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(labels.legacyGallery.title);
    const link = page.getByRole("link", { name: labels.clientGallery.download });
    await expect(link).toHaveCount(1);
    // Owner decision (AB#435): the package holds every photograph on the page.
    // The fixture's package and page both hold one photograph, so the singular form shows.
    await expect(galleryImages(page)).toHaveCount(1);
    // With the package's own size, in the locale's number format (AB#435): the fixture is 393 bytes.
    const size = finnish ? "0,1 MB" : "0.1 MB";
    await expect(page.getByText(labels.clientGallery.zipCaption.replace("{contents}", labels.clientGallery.zipContents.one).replace("{size}", size), { exact: true })).toBeVisible();
    await expect(page.locator("main details")).toContainText(labels.clientGallery.sharing.downloadWithZip);
    await expect(link).toHaveAttribute("download", "photographs.zip");
    await expect(link).toHaveAttribute("referrerpolicy", "no-referrer");
    const downloadPromise = page.waitForEvent("download");
    await link.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("photographs.zip");
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const bytes = Buffer.concat(chunks);
    expect(bytes.subarray(0, 4).toString("hex")).toBe("504b0304");
    expect(bytes.subarray(-22, -18).toString("hex")).toBe("504b0506");
    expect(bytes.readUInt16LE(bytes.length - 12)).toBe(1);
    expect(bytes.toString("latin1")).toContain("image-0001.jpg");
    expect(externalRequests).toEqual([]);
  });
  test(`finite unlisted delivery ${locale} shows gallery details and its cutoff in the site's zone`, async ({ page, externalRequests }) => {
    await page.goto(`${finiteRoute}?locale=${locale}`);
    const times = page.locator("main time");
    // The date, the cutoff in the info line, and the cutoff in the closed sharing notes.
    await expect(times).toHaveCount(3);
    await expect(times.first()).toHaveAttribute("datetime", fixtureGalleryDate);
    await expect(times.first()).toHaveText(finnish ? "29. helmikuuta 2024" : "29 February 2024");
    await expect(page.getByText(descriptionLead, { exact: false })).toHaveText(
      finnish ? "Kuvia rannikolta. Mukana myös muotokuvia." : "Photographs from the coast. Portraits are included.",
    );
    for (const time of [times.nth(1), times.nth(2)]) {
      await expect(time).toHaveAttribute("datetime", fixtureDeadline);
      await expect(time).toHaveText(localDeadline(finnish));
    }
    // No ZIP in this fixture: the cutoff speaks of viewing only, with no zone label.
    await expect(page.getByText(labels.clientGallery.viewableUntil.replace("{date}", localDeadline(finnish)), { exact: true })).toBeVisible();
    await expect(galleryImages(page)).toHaveCount(2);
    expect(externalRequests).toEqual([]);
  });
  test.describe(`unlisted delivery ${locale} without JavaScript`, () => {
    test.use({ javaScriptEnabled: false });
    test("keeps complete images and authored heading visible", async ({ page, externalRequests }) => {
      const response = await page.goto(`${route}?locale=${locale}`);
      expect(response?.status()).toBe(200); await expect(galleryImages(page)).toHaveCount(2);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(finnish ? "Piilotettu toimitus" : "Unlisted delivery");
      expect(externalRequests).toEqual([]);
    });
    test("keeps the description, date and cutoff visible without JavaScript", async ({ page, externalRequests }) => {
      await page.goto(`${finiteRoute}?locale=${locale}`);
      await expect(page.getByText(descriptionLead, { exact: false })).toBeVisible();
      await expect(page.locator(`time[datetime="${fixtureGalleryDate}"]`)).toBeVisible();
      await expect(page.locator(`time[datetime="${fixtureDeadline}"]`).first()).toBeVisible();
      expect(externalRequests).toEqual([]);
    });
  });
}
test("the site header switches a delivery's language as a new document on the same handle (AB#435)", async ({ page, externalRequests }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${route}?locale=fi`);
  await expect(page.locator("html")).toHaveAttribute("data-language-menu", "");
  // The page's own switch is the scriptless fallback; with the menu showing it is hidden.
  await expect(page.getByRole("main").getByRole("navigation")).toBeHidden();
  const english = page.getByRole("banner").getByRole("link", { name: languageName("en-GB") });
  await expect(english).toHaveAttribute("href", `${route}?locale=en-GB`);
  await english.click();
  await expect(page).toHaveURL(`${HARNESS_BASE_URL}${route}?locale=en-GB`);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Unlisted delivery");
  await expect(page.getByRole("banner").getByRole("link", { name: languageName("fi") })).toHaveAttribute("href", `${route}?locale=fi`);
  await page.goBack();
  await expect(page.locator("html")).toHaveAttribute("lang", "fi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Piilotettu toimitus");
  expect(externalRequests).toEqual([]);
});
test.describe("delivery language switch without JavaScript (AB#435)", () => {
  test.use({ javaScriptEnabled: false });
  test("keeps the page's own plain links as the fallback", async ({ page }) => {
    await page.goto(`${route}?locale=fi`);
    const link = page.getByRole("main").getByRole("navigation", { name: getBuiltInLabels("fi").contentTree.languages }).getByRole("link", { name: languageName("en-GB") });
    await link.click();
    await expect(page).toHaveURL(`${HARNESS_BASE_URL}${route}?locale=en-GB`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
    await expect(page.getByRole("banner")).toBeVisible();
  });
});
test("unknown new handles stay unavailable with reserved-page headers", async ({ request }) => {
  for (const digit of ["7", "8", "0"]) {
    const response = await request.get(`/client-gallery/${digit.repeat(32)}`);
    expect(response.status()).toBe(404); expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow"); expect(response.headers()["referrer-policy"]).toBe("no-referrer");
  }
});
test("new provider failures stay errors rather than mock or empty galleries", async ({ request }) => {
  const response = await request.get(`/client-gallery/${"9".repeat(32)}`);
  expect(response.status()).toBe(500); expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(await response.text()).not.toContain("synthetic-read-credential");
});
