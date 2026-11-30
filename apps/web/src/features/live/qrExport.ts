/**
 * QR-Codes für Präsentationen (E-57): statischer Start-/Ende-Code als PNG/SVG und als fertige 16:9-Folie.
 * Reine Hilfen (Dateiname, Texte, Umbruch) sind in __tests__/qrExport.test.ts getestet; das Zeichnen braucht einen Browser.
 */
import QRCode from 'qrcode';
import { tl } from '@/i18n/live';
import { dateDe, hm } from './time';

export type QrKind = 'start' | 'end';

export const SLIDE_WIDTH = 1920;
export const SLIDE_HEIGHT = 1080;
/** Kantenlänge des einzelnen QR-PNG – groß genug für Beamer und Druck */
export const QR_PNG_SIZE = 1200;

const INK = '#1D2433';
const MUTED = '#5F6B7D';
const FRAME: Record<QrKind, { bg: string; text: string }> = {
  start: { bg: '#DCE5FC', text: '#223C8F' },
  end: { bg: '#FDE7C2', text: '#5A3A00' },
};

/** „qr-einchecken-erste-hilfe-2026-12-04“ (ohne Endung) */
export function qrFileBase(titel: string, kind: QrKind, startAt: string | Date): string {
  const slug = titel
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(startAt));
  return ['qr', kind === 'start' ? 'einchecken' : 'auschecken', slug || 'termin', d].join('-');
}

export interface SlideRun {
  titel: string;
  startAt: string;
  endAt: string;
  /** z. B. „Live-Online · Microsoft Teams“ oder der Ort */
  where?: string | null;
  tenantName?: string | null;
}

/** Texte der Folie – dieselben Formulierungen wie auf dem Aushang. */
export function slideTexts(run: SlideRun, kind: QrKind, validWindow: { from: string; until: string }) {
  const p = tl.print;
  return {
    eyebrow: [run.tenantName, `${dateDe(run.startAt)} · ${hm(run.startAt)}–${hm(run.endAt)}`, run.where].filter(Boolean).join(' · '),
    title: run.titel,
    pill: p.title(kind),
    lead: p.lead(kind),
    valid: tl.org.present.slideValid(`${dateDe(validWindow.from)} ${hm(validWindow.from)}`, `${dateDe(validWindow.until)} ${hm(validWindow.until)}`),
  };
}

/** Wortweiser Umbruch auf `maxWidth`; zu lange Zeilen werden nach `maxLines` mit „…“ gekürzt. */
export function wrapWords(text: string, maxWidth: number, measure: (s: string) => number, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (!line || measure(next) <= maxWidth) line = next;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1]!;
  while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1).trimEnd();
  kept[maxLines - 1] = `${last}…`;
  return kept;
}

/**
 * Größte Schrift aus `sizes` (absteigend), bei der jedes Wort in `maxWidth` passt und der Text höchstens `maxLines`
 * Zeilen braucht; sonst die kleinste.
 */
export function fitFontSize(text: string, sizes: number[], maxWidth: number, measureAt: (px: number) => (s: string) => number, maxLines = 3): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  for (const px of sizes) {
    const m = measureAt(px);
    if (words.every((w) => m(w) <= maxWidth) && wrapWords(text, maxWidth, m, maxLines + 1).length <= maxLines) return px;
  }
  return sizes.at(-1)!;
}

const qrOptions = (width: number) => ({ width, margin: 1, errorCorrectionLevel: 'M' as const, color: { dark: INK, light: '#FFFFFF' } });

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG konnte nicht erzeugt werden'))), 'image/png'));
}

/** Nur der QR-Code als PNG (weißer Rand, scharf, `size` px). */
export async function qrPng(url: string, size = QR_PNG_SIZE): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, url, qrOptions(size));
  return toBlob(canvas);
}

/** Der QR-Code als SVG-Datei (wie vom Server erzeugt). */
export const qrSvgBlob = (svg: string) => new Blob([svg], { type: 'image/svg+xml' });

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Fertige Folie 1920×1080: links Titel, Termin und Anleitung, rechts der Code im farbigen Rahmen. */
export async function slidePng(run: SlideRun, kind: QrKind, qr: { url: string; validWindow: { from: string; until: string } }): Promise<Blob> {
  await document.fonts?.ready;
  const t = slideTexts(run, kind, qr.validWindow);
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_WIDTH;
  canvas.height = SLIDE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Zeichnen wird von diesem Browser nicht unterstützt');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SLIDE_WIDTH, SLIDE_HEIGHT);

  // Rechts: Code im farbigen Rahmen
  const frame = 820;
  const fx = SLIDE_WIDTH - frame - 110;
  const fy = (SLIDE_HEIGHT - frame) / 2;
  ctx.fillStyle = FRAME[kind].bg;
  roundRect(ctx, fx, fy, frame, frame, 64);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, fx + 40, fy + 40, frame - 80, frame - 80, 44);
  ctx.fill();
  const code = document.createElement('canvas');
  const qrSize = frame - 140;
  await QRCode.toCanvas(code, qr.url, qrOptions(qrSize));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(code, fx + 70, fy + 70, qrSize, qrSize);

  // Links: Texte
  const left = 120;
  const maxW = fx - left - 90;
  const heading = (px: number) => `700 ${px}px 'Plus Jakarta Sans', Inter, system-ui, sans-serif`;
  const body = (px: number, weight = 400) => `${weight} ${px}px Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'top';

  ctx.font = body(34);
  ctx.fillStyle = MUTED;
  const eyebrow = wrapWords(t.eyebrow, maxW, (s) => ctx.measureText(s).width, 2);
  const titlePx = fitFontSize(t.title, [76, 68, 60, 54, 48], maxW, (px) => {
    ctx.font = heading(px);
    return (s) => ctx.measureText(s).width;
  });
  const titleLh = Math.round(titlePx * 1.18);
  ctx.font = heading(titlePx);
  const title = wrapWords(t.title, maxW, (s) => ctx.measureText(s).width, 3);
  const blockH = eyebrow.length * 46 + 28 + title.length * titleLh + 48 + 96 + 52 + 60 + 40 + 2 * 44;
  let y = Math.max(90, (SLIDE_HEIGHT - blockH) / 2);

  ctx.font = body(34);
  ctx.fillStyle = MUTED;
  for (const l of eyebrow) {
    ctx.fillText(l, left, y);
    y += 46;
  }
  y += 28;
  ctx.font = heading(titlePx);
  ctx.fillStyle = INK;
  for (const l of title) {
    ctx.fillText(l, left, y, maxW);
    y += titleLh;
  }
  y += 48;

  ctx.font = heading(52);
  const pillW = ctx.measureText(t.pill).width + 112;
  ctx.fillStyle = FRAME[kind].bg;
  roundRect(ctx, left, y, pillW, 96, 48);
  ctx.fill();
  ctx.fillStyle = FRAME[kind].text;
  ctx.textBaseline = 'middle';
  ctx.fillText(t.pill, left + 56, y + 50);
  ctx.textBaseline = 'top';
  y += 96 + 52;

  ctx.font = body(44, 600);
  ctx.fillStyle = INK;
  for (const l of wrapWords(t.lead, maxW, (s) => ctx.measureText(s).width, 2)) {
    ctx.fillText(l, left, y);
    y += 60;
  }
  y += 40;
  ctx.font = body(30);
  ctx.fillStyle = MUTED;
  for (const l of wrapWords(t.valid, maxW, (s) => ctx.measureText(s).width, 3)) {
    ctx.fillText(l, left, y);
    y += 44;
  }
  return toBlob(canvas);
}

export function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
