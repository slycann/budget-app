#!/usr/bin/env node
// Versioning helpers for the Budget app.
//
//   node scripts/release.mjs status          Where things stand: production, dev, what's unreleased
//   node scripts/release.mjs check           CI gate for release PRs into main
//   node scripts/release.mjs notes <version> Print a version's CHANGELOG section (release notes)
//
// Versions live in package.json and CHANGELOG.md. A production release is a dated CHANGELOG
// section plus a vX.Y.Z git tag, which the Release workflow creates when a release merges.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// ─── Pure helpers (unit-tested in release.test.mjs) ──────────────────────────

const VERSION_RE = /^\d+\.\d+\.\d+$/;
const HEADING_RE = /^## (\d+\.\d+\.\d+) — (.+)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isVersion(value) {
  return VERSION_RE.test(value);
}

/** -1, 0 or 1, comparing MAJOR.MINOR.PATCH numerically ("0.10.0" > "0.9.0"). */
export function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

/** Splits CHANGELOG.md into sections: { version, label, dated, body }. */
export function parseChangelog(text) {
  const sections = [];
  let current = null;
  for (const line of text.split('\n')) {
    const heading = HEADING_RE.exec(line);
    if (heading) {
      current = { version: heading[1], label: heading[2].trim(), lines: [] };
      sections.push(current);
    } else if (line.startsWith('## ')) {
      current = null; // some other level-2 heading
    } else if (current) {
      current.lines.push(line);
    }
  }
  return sections.map(({ version, label, lines }) => ({
    version,
    label,
    dated: DATE_RE.test(label),
    body: lines.join('\n').trim(),
  }));
}

export function sectionFor(text, version) {
  return parseChangelog(text).find((s) => s.version === version);
}

// ─── Git and file access ─────────────────────────────────────────────────────

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function tryGit(...args) {
  try {
    return git(...args);
  } catch {
    return null;
  }
}

function latestTag(ref) {
  return ref
    ? tryGit('describe', '--tags', '--abbrev=0', '--match', 'v*', ref)
    : tryGit('tag', '--list', 'v*', '--sort=-v:refname')?.split('\n')[0] || null;
}

function siteUrl() {
  const remote = tryGit('remote', 'get-url', 'origin') ?? '';
  const match = /github\.com[:/]([^/]+)\/([^/.]+)/.exec(remote);
  return match ? `https://${match[1].toLowerCase()}.github.io/${match[2]}/` : null;
}

// ─── Commands ────────────────────────────────────────────────────────────────

function status() {
  const fetched = tryGit('fetch', 'origin', '--tags', '--quiet') !== null;
  const site = siteUrl();
  const out = [];

  out.push('Where things stand' + (fetched ? '' : " (couldn't reach GitHub; showing what this computer last saw)"));
  out.push('');

  const prodTag = latestTag('origin/main');
  if (prodTag) {
    const date = tryGit('log', '-1', '--format=%cs', prodTag);
    out.push(`  Production   ${prodTag}, released ${date}${site ? `   ${site}` : ''}`);
  } else {
    out.push('  Production   no release tagged yet');
  }

  const devPkg = tryGit('show', 'origin/dev:package.json');
  const devVersion = devPkg ? JSON.parse(devPkg).version : '?';
  const ahead = (tryGit('log', '--oneline', '--no-merges', 'origin/main..origin/dev') ?? '').split('\n').filter(Boolean);
  out.push(
    `  Dev          building v${devVersion}, ${ahead.length} commit${ahead.length === 1 ? '' : 's'} not in production` +
      (site ? `   ${site}dev/` : ''),
  );

  const changelog = tryGit('show', 'origin/dev:CHANGELOG.md');
  const unreleased = changelog ? parseChangelog(changelog).filter((s) => !s.dated) : [];
  for (const section of unreleased) {
    out.push('');
    out.push(`  Waiting for release as v${section.version} (CHANGELOG.md):`);
    for (const line of section.body.split('\n').filter((l) => l.startsWith('- '))) {
      out.push(`    ${line.length > 110 ? `${line.slice(0, 107)}...` : line}`);
    }
  }

  if (ahead.length) {
    out.push('');
    out.push('  Commits on dev not in production:');
    for (const line of ahead) out.push(`    ${line}`);
  }

  const branch = tryGit('branch', '--show-current') || '(detached)';
  const dirty = (tryGit('status', '--porcelain') ?? '').split('\n').filter(Boolean).length;
  const unpushed = tryGit('rev-list', '--count', '@{upstream}..HEAD');
  out.push('');
  out.push(
    `  This computer: on ${branch}, ${dirty} uncommitted file${dirty === 1 ? '' : 's'}` +
      (unpushed === null ? '' : `, ${unpushed} unpushed commit${unpushed === '1' ? '' : 's'}`),
  );

  console.log(out.join('\n'));
}

function check() {
  const problems = [];
  const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
  const changelog = readFileSync('CHANGELOG.md', 'utf8');

  if (!isVersion(version)) problems.push(`package.json version "${version}" should look like 1.2.3.`);

  const previous = latestTag();
  if (previous && isVersion(version) && compareVersions(version, previous.replace(/^v/, '')) <= 0) {
    problems.push(`package.json version ${version} must be newer than the latest release, ${previous}.`);
  }

  const section = sectionFor(changelog, version);
  if (!section) {
    problems.push(`CHANGELOG.md has no "## ${version} — <date>" section.`);
  } else if (!section.dated) {
    problems.push(`CHANGELOG.md's ${version} section says "${section.label}". Change it to today's date (YYYY-MM-DD) to release.`);
  } else if (!section.body) {
    problems.push(`CHANGELOG.md's ${version} section is empty.`);
  }

  if (problems.length) {
    console.error('Not ready to release:\n' + problems.map((p) => `  - ${p}`).join('\n'));
    process.exit(1);
  }
  console.log(`Ready to release v${version} (previous: ${previous ?? 'none'}).`);
}

function notes(version) {
  const section = version && sectionFor(readFileSync('CHANGELOG.md', 'utf8'), version);
  if (!section) {
    console.error(`No CHANGELOG.md section for ${version ?? '(no version given)'}.`);
    process.exit(1);
  }
  console.log(section.body);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, arg] = process.argv.slice(2);
  if (command === 'status') status();
  else if (command === 'check') check();
  else if (command === 'notes') notes(arg);
  else {
    console.error('Usage: node scripts/release.mjs status | check | notes <version>');
    process.exit(1);
  }
}
