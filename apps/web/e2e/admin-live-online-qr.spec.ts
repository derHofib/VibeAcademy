import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ApiClient, apiUp, registerDozent, uniqueEmail } from './admin-seed';

/**
 * E-57, Abnahme gegen die echte API: Live-Online-Termin (Teams) über „Termin anlegen“ – direkt danach stehen Start- und
 * Ende-QR als Folie (PNG 16:9), QR-PNG und SVG bereit. Screenshots nach docs/screenshots/phase-4/qr-praesentation/.
 */
test.skip(({ baseURL }) => !baseURL?.includes(':5176'), 'nur mit playwright.admin.config.ts (Proxy auf die API)');

const SHOTS = fileURLToPath(new URL('../../../docs/screenshots/phase-4/qr-praesentation/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });
const isoDay = (offsetDays: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offsetDays * 86_400_000));
/** Breite/Höhe aus dem IHDR-Block einer PNG-Datei */
const pngSize = (buf: Buffer) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), png: buf.subarray(1, 4).toString() === 'PNG' });

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
}

test('Teams-Schulung anlegen: QR-Codes sofort als Folie, PNG und SVG', async ({ page }) => {
  expect(await apiUp(), 'API auf Port 3000 erreichbar').toBe(true);
  const email = uniqueEmail('teamsqr');
  const password = 'sicheres-passwort-42';
  const api = new ApiClient();
  await registerDozent(api, { name: 'Dennis Hofmann', organisation: 'Muster Elektrotechnik GmbH', email, password });
  const training = await api.call<{ id: string }>('POST', '/trainings', { titel: 'Datenschutz-Unterweisung 2027', format: 'praesenz', defaultDelivery: 'live_online' });
  await api.call('PATCH', `/trainings/${training.id}`, { defaultPlatform: 'teams', defaultMeetingUrl: 'https://teams.microsoft.com/l/meetup-join/beispiel' });
  const sfx = email.split('@')[0]!.split('-').at(-1);
  await api.call('POST', '/persons', { name: 'Lea Wagner', email: `lea-${sfx}@example.org` });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/\/verwaltung$/);

  await page.goto('/verwaltung/termine');
  await page.getByRole('button', { name: 'Termin anlegen' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Termin anlegen' });
  await sheet.getByRole('radio', { name: 'Präsenz (intern)' }).click();
  await sheet.getByLabel('Schulung aus dem Katalog').selectOption(training.id);
  // Vorgaben der Schulung: Live-Online, Teams, Link
  await expect(sheet.getByRole('radio', { name: 'Live-Online (Teams …)' })).toHaveAttribute('aria-checked', 'true');
  await expect(sheet.getByLabel('Plattform', { exact: true })).toHaveValue('teams');
  await expect(sheet.getByLabel('Besprechungslink')).toHaveValue('https://teams.microsoft.com/l/meetup-join/beispiel');
  await expect(sheet.getByLabel('Ort', { exact: true })).toHaveCount(0);
  await expect(sheet.getByTestId('qr-vorab-hinweis')).toBeVisible();
  await sheet.getByRole('radio', { name: 'Präsenz (intern)' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}1440-anlegen.png` });
  await sheet.getByLabel('Datum', { exact: true }).fill(isoDay(7));
  await sheet.getByLabel('Beginn', { exact: true }).fill('09:00');
  await sheet.getByLabel('Ende', { exact: true }).fill('10:30');
  await sheet.getByRole('checkbox', { name: 'Lea Wagner' }).check();
  await sheet.getByRole('button', { name: 'Termin anlegen' }).click();

  // Trainer-Ansicht: beide Codes sofort sichtbar
  await expect(page).toHaveURL(/\/verwaltung\/termine\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Live-Online · Microsoft Teams · Trainer-Ansicht')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Besprechung öffnen' })).toHaveAttribute('href', 'https://teams.microsoft.com/l/meetup-join/beispiel');
  const startCol = page.getByTestId('praesentation-start');
  const endCol = page.getByTestId('praesentation-end');
  await expect(startCol.getByTestId('qr-start')).toBeVisible();
  await expect(endCol.getByTestId('qr-end')).toBeVisible();
  await expect(page.getByText('noch nicht eingecheckt')).toBeVisible();
  await noSeriousA11y(page);
  await page.screenshot({ path: `${SHOTS}1440-trainer-ansicht.png`, fullPage: true });

  // Folie herunterladen: 1920×1080 PNG
  const [slide] = await Promise.all([page.waitForEvent('download'), startCol.getByRole('button', { name: /Folie \(PNG, 16:9\)/ }).click()]);
  expect(slide.suggestedFilename()).toMatch(/^qr-einchecken-datenschutz-unterweisung-2027-\d{4}-\d{2}-\d{2}-folie\.png$/);
  const slidePath = await slide.path();
  expect(pngSize(readFileSync(slidePath))).toEqual({ w: 1920, h: 1080, png: true });
  copyFileSync(slidePath, `${SHOTS}folie-einchecken.png`);
  await expect(page.getByRole('status').filter({ hasText: 'heruntergeladen' })).toBeVisible();

  const [endSlide] = await Promise.all([page.waitForEvent('download'), endCol.getByRole('button', { name: /Folie \(PNG, 16:9\)/ }).click()]);
  expect(endSlide.suggestedFilename()).toMatch(/^qr-auschecken-.*-folie\.png$/);
  copyFileSync(await endSlide.path(), `${SHOTS}folie-auschecken.png`);

  // PNG/SVG/Link stehen unter „Weitere Formate“
  await startCol.getByText('Weitere Formate').click();
  await endCol.getByText('Weitere Formate').click();
  const [png] = await Promise.all([page.waitForEvent('download'), startCol.getByRole('button', { name: /QR als PNG/ }).click()]);
  expect(pngSize(readFileSync(await png.path()))).toMatchObject({ w: 1200, h: 1200, png: true });
  const [svg] = await Promise.all([page.waitForEvent('download'), endCol.getByRole('button', { name: /SVG/ }).click()]);
  expect(svg.suggestedFilename()).toMatch(/\.svg$/);
  expect(readFileSync(await svg.path(), 'utf8')).toContain('<svg');

  // Handy-Ansicht der Trainer-Seite
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${SHOTS}390-trainer-ansicht.png`, fullPage: true });
});
