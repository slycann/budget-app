import { describe, expect, it } from 'vitest';
import { keyBytes, pushSupport } from './push';

describe('pushSupport', () => {
  it('works wherever the browser offers it', () => {
    expect(pushSupport(true, 'iphone', true)).toBe('yes');
    expect(pushSupport(true, 'android', false)).toBe('yes');
  });

  it('sends iPhones in Safari to the home-screen icon', () => {
    expect(pushSupport(false, 'iphone', false)).toBe('install');
  });

  it("doesn't tell anyone to install when that wouldn't help", () => {
    expect(pushSupport(false, 'iphone', true)).toBe('no');
    expect(pushSupport(false, 'computer', false)).toBe('no');
  });
});

describe('keyBytes', () => {
  it('reads the URL-safe characters', () => {
    expect([...keyBytes('-_-_')]).toEqual([251, 255, 191]);
  });

  it('reads a key whose length is not a multiple of four', () => {
    expect([...keyBytes('BAECAw')]).toEqual([4, 1, 2, 3]);
  });
});
