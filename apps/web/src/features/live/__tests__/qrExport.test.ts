import { fitFontSize, qrFileBase, slideTexts, wrapWords } from '../qrExport';
import { runWhere } from '../organizer/PresentationQr';

describe('QR für Präsentationen (E-57)', () => {
  it('Dateiname: Art, lesbarer Titel ohne Umlaute, Datum in Berlin', () => {
    expect(qrFileBase('Erste Hilfe – Auffrischung (Büro)', 'start', '2026-12-04T07:00:00Z')).toBe('qr-einchecken-erste-hilfe-auffrischung-buero-2026-12-04');
    expect(qrFileBase('Größenänderung', 'end', '2026-12-31T23:30:00Z')).toBe('qr-auschecken-groessenaenderung-2027-01-01');
    expect(qrFileBase('!!!', 'start', '2026-12-04T07:00:00Z')).toBe('qr-einchecken-termin-2026-12-04');
    expect(qrFileBase('x'.repeat(80), 'start', '2026-12-04T07:00:00Z').length).toBeLessThan(80);
  });

  it('Folientexte wie auf dem Aushang, mit Plattform und Gültigkeit', () => {
    const t = slideTexts(
      { titel: 'Datenschutz-Unterweisung', startAt: '2026-12-04T08:00:00Z', endAt: '2026-12-04T09:00:00Z', where: 'Live-Online · Microsoft Teams', tenantName: 'Muster GmbH' },
      'start',
      { from: '2026-12-04T07:30:00Z', until: '2026-12-04T10:00:00Z' },
    );
    expect(t).toEqual({
      eyebrow: 'Muster GmbH · 04.12.2026 · 09:00–10:00 · Live-Online · Microsoft Teams',
      title: 'Datenschutz-Unterweisung',
      pill: 'Einchecken',
      lead: 'Mit dem Handy scannen, um einzuchecken.',
      valid: 'Gültig 04.12.2026 08:30 bis 04.12.2026 11:00. Es werden keine Standortdaten erfasst.',
    });
    expect(slideTexts({ titel: 'X', startAt: '2026-12-04T08:00:00Z', endAt: '2026-12-04T09:00:00Z' }, 'end', { from: '2026-12-04T07:30:00Z', until: '2026-12-04T10:00:00Z' }).pill).toBe('Auschecken');
  });

  it('Umbruch nach Breite, Kürzung mit „…“ nach maxLines', () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapWords('eins zwei drei vier', 100, measure)).toEqual(['eins zwei', 'drei vier']);
    expect(wrapWords('ueberlangeswortohnepause', 50, measure)).toEqual(['ueberlangeswortohnepause']);
    const cut = wrapWords('a b c d e f g h', 30, measure, 2);
    expect(cut).toHaveLength(2);
    expect(cut[1]!.endsWith('…')).toBe(true);
    expect(measure(cut[1]!)).toBeLessThanOrEqual(30);
  });

  it('Titelschrift wird kleiner, bis jedes Wort in die Breite passt', () => {
    const measureAt = (px: number) => (s: string) => s.length * px * 0.6;
    expect(fitFontSize('Kurz', [76, 60, 48], 800, measureAt)).toBe(76);
    // 24 Zeichen: bei 76 px 1094 px breit, bei 54 px 778 px
    expect(fitFontSize('Datenschutz-Unterweisung 2027', [76, 68, 60, 54, 48], 800, measureAt)).toBe(54);
    expect(fitFontSize('Arbeitnehmerüberlassungsgesetzunterweisung', [76, 48], 800, measureAt)).toBe(48);
    expect(fitFontSize('eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf', [76, 48], 400, measureAt, 3)).toBe(48);
  });

  it('Ort der Folie: Plattform bei Live-Online, sonst der Ort', () => {
    expect(runWhere({ delivery: 'live_online', platform: 'teams', ort: null })).toBe('Live-Online · Microsoft Teams');
    expect(runWhere({ delivery: 'live_online', platform: null, ort: null })).toBe('Live-Online · Online-Besprechung');
    expect(runWhere({ delivery: 'praesenz', platform: null, ort: 'Schulungsraum Lager' })).toBe('Schulungsraum Lager');
  });
});
