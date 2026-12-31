import { describe, expect, it } from 'vitest';
import { deviceType } from './install';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36';

describe('deviceType', () => {
  it('tells phones, tablets and computers apart', () => {
    expect(deviceType(IPHONE, 5)).toBe('iphone');
    expect(deviceType(ANDROID, 5)).toBe('android');
    expect(deviceType(MAC, 0)).toBe('computer');
  });

  it('spots an iPad, which says it is a Mac', () => {
    expect(deviceType(MAC, 5)).toBe('iphone');
  });
});
