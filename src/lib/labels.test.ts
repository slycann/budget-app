import { describe, expect, it } from 'vitest';
import { LABELS, labelsOn, NO_LABELS } from './labels';

const names = (labels: Parameters<typeof labelsOn>[0]) => labelsOn(labels).map((l) => l.name);

describe('labelsOn', () => {
  it('lists only the labels that are ticked, in a fixed order', () => {
    expect(names(NO_LABELS)).toEqual([]);
    expect(names({ is_gift: false, is_travel: true })).toEqual(['Travel']);
    expect(names({ is_travel: true, is_gift: true })).toEqual(['Gift', 'Travel']);
  });
});

describe('NO_LABELS', () => {
  it('has every label, all off', () => {
    expect(Object.keys(NO_LABELS).sort()).toEqual(LABELS.map((l) => l.key).sort());
    expect(Object.values(NO_LABELS)).not.toContain(true);
  });
});
