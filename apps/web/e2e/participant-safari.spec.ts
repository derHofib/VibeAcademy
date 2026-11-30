import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { API, seedParticipantTraining } from './participant-seed';

/**
 * Safari-Bedingungen im Chromium nachgestellt: Safari kennt (Stand Ende 2026) weder `for await` über einen
 * ReadableStream noch `Map/WeakMap.prototype.getOrInsertComputed`. PDF.js 5 (moderne Variante) braucht beides –
 * im Lese-Viewer stand dann statt der Seite „undefined is not a function (near '…i of e…')“.
 * Der Test entfernt die Funktionen vor dem Laden der App und prüft, dass die Seiten trotzdem erscheinen.
 */
test('Lese-Viewer zeigt PDF-Seiten auch ohne Stream-Iteration und getOrInsertComputed (Safari)', async ({ page }) => {
  const up = await fetch(`${API}/api/health`).then((r) => r.ok).catch(() => false);
  test.skip(!up, `API unter ${API} nicht erreichbar`);
  const [inv] = await seedParticipantTraining({ people: 1, wordsPerPage: [20, 20], questions: 1, quizQuestionCount: 1 });

  await page.addInitScript(() => {
    delete (ReadableStream.prototype as unknown as Record<symbol, unknown>)[Symbol.asyncIterator];
    delete (Map.prototype as unknown as Record<string, unknown>).getOrInsertComputed;
    delete (WeakMap.prototype as unknown as Record<string, unknown>).getOrInsertComputed;
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`/s/${inv!.token}`);
  // Bedingungen greifen wirklich
  expect(await page.evaluate(() => Symbol.asyncIterator in ReadableStream.prototype)).toBe(false);
  await page.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(page).toHaveURL(/\/lesen/);
  await expect(page.getByTestId('pdf-canvas')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);
  // Seite ist wirklich gezeichnet (nicht nur leere Leinwand)
  await expect
    .poll(() =>
      page.getByTestId('pdf-canvas').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let dark = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i]! < 128 && d[i + 3]! > 0) dark++;
        return dark;
      }),
    )
    .toBeGreaterThan(50);
  expect(errors).toEqual([]);
});

/**
 * E-58: Person ohne E-Mail und ohne Konto (Link von der Verwaltung kopiert/gedruckt) kann lesen, den Wissenscheck machen
 * und über ihren persönlichen Link unterschreiben – ebenfalls unter Safari-Bedingungen.
 */
test('Ohne E-Mail: Unterschrift über den persönlichen Link (Safari-Bedingungen)', async ({ page }) => {
  test.setTimeout(120_000);
  const up = await fetch(`${API}/api/health`).then((r) => r.ok).catch(() => false);
  test.skip(!up, `API unter ${API} nicht erreichbar`);
  const [inv] = await seedParticipantTraining({ people: 1, wordsPerPage: [20, 20], questions: 1, quizQuestionCount: 1, withoutEmail: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    delete (ReadableStream.prototype as unknown as Record<symbol, unknown>)[Symbol.asyncIterator];
    delete (Map.prototype as unknown as Record<string, unknown>).getOrInsertComputed;
    delete (WeakMap.prototype as unknown as Record<string, unknown>).getOrInsertComputed;
  });
  await page.goto(`/s/${inv!.token}`);
  await page.getByRole('button', { name: 'Los geht’s' }).click();
  const ring = page.getByTestId('ring-button');
  for (let n = 1; n <= 2; n++) {
    await expect(page.getByTestId('pdf-canvas')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('region', { name: `Seite ${n}` })).toBeVisible();
    await page.mouse.move(300 + n, 300);
    await expect(ring).toHaveAttribute('data-state', 'ready', { timeout: 30_000 });
    await page.mouse.move(310 + n, 310);
    await ring.click();
  }
  await expect(page).toHaveURL(/\/wissenscheck$/);
  await page.getByRole('button', { name: 'Gegen Wiedereinschalten sichern' }).click();
  await ring.click();
  await expect(page.getByRole('heading', { name: 'Bestanden!' })).toBeVisible();
  await ring.click();

  await expect(page).toHaveURL(/\/abschluss$/);
  await expect(page.getByTestId('unterschrift-ueber-link')).toContainText('über deinen persönlichen Link');
  await expect(page.getByRole('button', { name: 'Code anfordern' })).toHaveCount(0);
  const submit = page.getByRole('button', { name: 'Verbindlich unterschreiben' });
  await expect(page.getByText('Noch offen: Bestätigung ankreuzen, unterschreiben')).toBeVisible();
  await page.getByRole('checkbox').check();
  const pad = page.getByTestId('signature-pad');
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + box.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 24; i++) await page.mouse.move(box.x + 30 + i * ((box.width - 60) / 24), box.y + box.height * (0.45 + 0.18 * Math.sin(i / 2)), { steps: 2 });
  await page.mouse.up();
  await expect(page.getByText(/Alles bereit/)).toBeVisible();
  await expect(submit).toBeEnabled();
  await page.screenshot({ path: fileURLToPath(new URL('../../../docs/screenshots/phase-4/unterschrift-ohne-email-390.png', import.meta.url)) });
  await submit.click();
  await expect(page.getByText(/N-\d{4}-\d{5}/).first()).toBeVisible({ timeout: 15_000 });
});
