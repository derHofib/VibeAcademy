import { polyfillReadableStreamIteration } from '../pdfjs';

describe('Safari-Polyfill für ReadableStream', () => {
  it('ergänzt die Iteration nur, wenn sie fehlt, und liefert alle Teile', async () => {
    class FakeStream {
      private chunks = ['a', 'b', 'c'];
      released = false;
      getReader() {
        return {
          read: async () => (this.chunks.length ? { done: false, value: this.chunks.shift() } : { done: true, value: undefined }),
          releaseLock: () => {
            this.released = true;
          },
        };
      }
    }
    expect(polyfillReadableStreamIteration(FakeStream.prototype as unknown as ReadableStream)).toBe(true);
    const s = new FakeStream();
    const got: string[] = [];
    for await (const v of s as unknown as AsyncIterable<string>) got.push(v);
    expect(got).toEqual(['a', 'b', 'c']);
    expect(s.released).toBe(true);
    expect(polyfillReadableStreamIteration(FakeStream.prototype as unknown as ReadableStream)).toBe(false);
  });
});
