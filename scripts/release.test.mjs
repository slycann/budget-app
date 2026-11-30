import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compareVersions, isVersion, parseChangelog, sectionFor } from './release.mjs';

describe('compareVersions', () => {
  it('compares numerically, not as text', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBe(1);
    expect(compareVersions('0.2.0', '0.2.1')).toBe(-1);
    expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  });
});

describe('isVersion', () => {
  it('accepts plain MAJOR.MINOR.PATCH only', () => {
    expect(isVersion('0.2.0')).toBe(true);
    expect(isVersion('0.2')).toBe(false);
    expect(isVersion('0.2.0-dev')).toBe(false);
  });
});

const sample = `# Changelog

Intro text.

## 0.3.0 — Unreleased (on dev)

### Added
- Planned costs

## 0.2.0 — 2026-12-10

### Added
- Invite links

## 0.1.0 — 2026-11-30

- First release
`;

describe('parseChangelog', () => {
  it('finds each version, whether it is dated, and its notes', () => {
    const sections = parseChangelog(sample);
    expect(sections.map((s) => [s.version, s.dated])).toEqual([
      ['0.3.0', false],
      ['0.2.0', true],
      ['0.1.0', true],
    ]);
    expect(sectionFor(sample, '0.2.0')?.body).toBe('### Added\n- Invite links');
    expect(sectionFor(sample, '9.9.9')).toBeUndefined();
  });

  it('parses the real CHANGELOG.md, with the package.json version present', () => {
    const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
    const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    expect(sectionFor(changelog, version)).toBeDefined();
    expect(sectionFor(changelog, '0.1.0')?.dated).toBe(true);
  });
});
