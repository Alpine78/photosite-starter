/**
 * The controller sentence of the proof page's privacy notice (ADR-0038 "Before
 * activation"). Identity and contact come from SiteSettings, never from the code;
 * without both the notice names the controller generically instead of rendering a
 * half-filled sentence or an unresolved placeholder.
 */
export function proofPrivacyController(
  copy: Readonly<{ privacyController: string; privacyControllerFallback: string }>,
  settings: Readonly<{ photographerName?: string; email?: string }>,
): string {
  const controller = settings.photographerName?.trim(), email = settings.email?.trim();
  if (!controller || !email) return copy.privacyControllerFallback;
  return copy.privacyController.replace("{controller}", () => controller).replace("{email}", () => email);
}
