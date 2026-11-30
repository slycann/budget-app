import { describe, expect, it } from 'vitest';
import { accessFor, cameFromEmailLink, emailLinkError, RELOCK_AFTER_MS, shouldRelock } from './lock';

const base = { loading: false, hasSession: true, pinSet: true, unlocked: false, settingPin: false };

describe('accessFor', () => {
  it('walks through the normal states', () => {
    expect(accessFor({ ...base, loading: true })).toBe('loading');
    expect(accessFor({ ...base, hasSession: false })).toBe('signed-out');
    expect(accessFor({ ...base, pinSet: false })).toBe('set-pin');
    expect(accessFor(base)).toBe('locked');
    expect(accessFor({ ...base, unlocked: true })).toBe('open');
  });

  it('keeps showing the PIN setup until it is finished', () => {
    expect(accessFor({ ...base, unlocked: true, settingPin: true })).toBe('set-pin');
  });

  it('never lets a PIN reset skip the lock', () => {
    // e.g. someone adds ?reset-pin to the address on a locked phone
    expect(accessFor({ ...base, unlocked: false, settingPin: true })).toBe('locked');
  });
});

describe('shouldRelock', () => {
  it('locks again only after the app was hidden long enough', () => {
    expect(shouldRelock(null, 10_000_000)).toBe(false);
    expect(shouldRelock(1_000, 1_000 + RELOCK_AFTER_MS - 1)).toBe(false);
    expect(shouldRelock(1_000, 1_000 + RELOCK_AFTER_MS)).toBe(true);
  });
});

describe('emailed links', () => {
  it('recognizes a sign-in link', () => {
    expect(cameFromEmailLink('#access_token=abc&refresh_token=def&type=magiclink')).toBe(true);
    expect(cameFromEmailLink('#foo=1&access_token=abc')).toBe(true);
    expect(cameFromEmailLink('')).toBe(false);
    expect(cameFromEmailLink('#error=access_denied')).toBe(false);
    expect(cameFromEmailLink('#not_access_token=1')).toBe(false);
  });

  it('explains a failed link', () => {
    expect(emailLinkError('')).toBeNull();
    expect(emailLinkError('#access_token=abc')).toBeNull();
    expect(emailLinkError('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toMatch(
      /expired/,
    );
    expect(emailLinkError('#error=server_error&error_description=Something+broke')).toBe('Something broke');
  });
});
