import { describe, expect, it } from 'vitest';
import { inviteUrl, signInRedirect } from './invites';

const origin = 'https://slycann.github.io';

describe('inviteUrl', () => {
  it('builds the join link under the app base path', () => {
    expect(inviteUrl(origin, '/budget-app/', 'abc123')).toBe('https://slycann.github.io/budget-app/join/abc123');
    expect(inviteUrl(origin, '/budget-app/dev/', 'abc123')).toBe('https://slycann.github.io/budget-app/dev/join/abc123');
    expect(inviteUrl('http://localhost:5173', '/', 'abc123')).toBe('http://localhost:5173/join/abc123');
  });

  it('escapes anything unexpected in the token', () => {
    expect(inviteUrl(origin, '/', 'a/b?c')).toBe('https://slycann.github.io/join/a%2Fb%3Fc');
  });
});

describe('signInRedirect', () => {
  it('lands on the app root', () => {
    expect(signInRedirect(origin, '/budget-app/')).toBe('https://slycann.github.io/budget-app/');
  });

  it('carries an invite token as a query parameter', () => {
    expect(signInRedirect(origin, '/budget-app/dev/', { invite: 'abc123' })).toBe(
      'https://slycann.github.io/budget-app/dev/?invite=abc123',
    );
  });

  it('asks for a new PIN after a "forgot PIN" link', () => {
    expect(signInRedirect(origin, '/budget-app/', { resetPin: true })).toBe('https://slycann.github.io/budget-app/?reset-pin=1');
    expect(signInRedirect(origin, '/', { invite: 'a b', resetPin: true })).toBe('https://slycann.github.io/?invite=a+b&reset-pin=1');
  });
});
