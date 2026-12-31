import { describe, expect, it } from 'vitest';
import { clearPendingCode, readPendingCode, savePendingCode } from './pendingCode';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const MINUTE = 60_000;

describe('a sign-in code someone is waiting for', () => {
  it('is remembered for an hour', () => {
    const store = memoryStore();
    expect(readPendingCode(store, 0)).toBeNull();
    savePendingCode('alex@example.com', store, 0);
    expect(readPendingCode(store, 59 * MINUTE)).toBe('alex@example.com');
    expect(readPendingCode(store, 60 * MINUTE)).toBeNull();
  });

  it('is forgotten after signing in or going back', () => {
    const store = memoryStore();
    savePendingCode('alex@example.com', store, 0);
    clearPendingCode(store);
    expect(readPendingCode(store, MINUTE)).toBeNull();
  });

  it('survives junk and blocked storage', () => {
    const store = memoryStore();
    store.setItem('budget.pendingCode.v1', '{not json');
    expect(readPendingCode(store, 0)).toBeNull();
    store.setItem('budget.pendingCode.v1', JSON.stringify({ email: 5 }));
    expect(readPendingCode(store, 0)).toBeNull();
    expect(readPendingCode(null, 0)).toBeNull();
    const blocked = () => {
      throw new Error('blocked');
    };
    const broken = { getItem: blocked, setItem: blocked, removeItem: blocked };
    expect(() => savePendingCode('alex@example.com', broken)).not.toThrow();
    expect(readPendingCode(broken)).toBeNull();
    expect(() => clearPendingCode(broken)).not.toThrow();
  });
});
