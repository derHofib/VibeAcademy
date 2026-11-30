/**
 * PDF.js für alle Anzeigen (Lese-Viewer, Belege). Wir laden die „legacy“-Variante: Die moderne Variante von PDF.js 5
 * setzt Funktionen voraus, die Safari (macOS/iOS) noch nicht hat – z. B. `Map.prototype.getOrInsertComputed`. Die
 * legacy-Variante bringt dafür Polyfills mit.
 *
 * Zusätzlich fehlt Safari das asynchrone Iterieren über `ReadableStream` (`for await … of stream`), das PDF.js in
 * `page.getTextContent()` benutzt; ohne das bricht jede Seite mit „undefined is not a function“ ab. Der Polyfill unten
 * ergänzt es nur, wenn es fehlt. (Im Worker hat PDF.js für diese Stelle einen eigenen Rückfallweg.)
 */
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

type PdfJs = typeof import('pdfjs-dist');

/** Ergänzt `ReadableStream.prototype[Symbol.asyncIterator]`, falls der Browser es nicht kennt. */
export function polyfillReadableStreamIteration(proto: ReadableStream | undefined = globalThis.ReadableStream?.prototype) {
  if (!proto || Symbol.asyncIterator in proto) return false;
  Object.defineProperty(proto, Symbol.asyncIterator, {
    configurable: true,
    writable: true,
    value: async function* <T>(this: ReadableStream<T>) {
      const reader = this.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) return;
          yield value;
        }
      } finally {
        reader.releaseLock();
      }
    },
  });
  return true;
}

let pdfjsPromise: Promise<PdfJs> | null = null;

/** PDF.js erst beim ersten Bedarf laden (eigener Chunk). */
export function loadPdfjs(): Promise<PdfJs> {
  pdfjsPromise ??= (import('pdfjs-dist/legacy/build/pdf.mjs') as Promise<PdfJs>).then((m) => {
    polyfillReadableStreamIteration();
    m.GlobalWorkerOptions.workerSrc = workerUrl;
    return m;
  });
  return pdfjsPromise;
}
