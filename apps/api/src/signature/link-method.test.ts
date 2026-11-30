import { describe, expect, it } from 'vitest';
import { linkMethod } from './signature.controller';

describe('Unterschrift über den persönlichen Link (E-58)', () => {
  it('Einstellung aus → immer Link; sonst nur ohne E-Mail und ohne Konto', () => {
    expect(linkMethod(false, true, true)).toBe('link');
    expect(linkMethod(true, false, false)).toBe('link_no_contact');
    expect(linkMethod(true, false, true)).toBeNull();
    expect(linkMethod(true, true, false)).toBeNull();
  });
});
