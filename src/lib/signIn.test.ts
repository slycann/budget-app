import { describe, expect, it } from 'vitest';
import { authErrorMessage, cleanCode, codeArrivedWhole, emailLinkError, isAlreadyRegisteredError } from './signIn';

describe('cleanCode', () => {
  it('keeps up to ten digits and drops everything else', () => {
    expect(cleanCode('12a3 4-56')).toBe('123456');
    expect(cleanCode('123 456 789 012')).toBe('1234567890');
    expect(cleanCode('')).toBe('');
  });
});

describe('codeArrivedWhole', () => {
  it('signs in when a whole code is pasted or filled in', () => {
    expect(codeArrivedWhole('', '123456')).toBe(true);
    expect(codeArrivedWhole('', '12345678')).toBe(true);
    expect(codeArrivedWhole('12', '123456')).toBe(true);
  });

  it('waits for a tap while digits are typed one at a time', () => {
    expect(codeArrivedWhole('12345', '123456')).toBe(false);
    expect(codeArrivedWhole('1234567', '12345678')).toBe(false);
  });

  it('ignores pasting something too short to be a code', () => {
    expect(codeArrivedWhole('', '1234')).toBe(false);
  });
});

describe('emailLinkError', () => {
  it('explains a failed link', () => {
    expect(emailLinkError('')).toBeNull();
    expect(emailLinkError('#access_token=abc')).toBeNull();
    expect(emailLinkError('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toMatch(
      /expired/,
    );
    expect(emailLinkError('#error=server_error&error_description=Something+broke')).toBe('Something broke');
  });
});

describe('authErrorMessage', () => {
  it('explains the errors people actually hit', () => {
    expect(authErrorMessage({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toMatch(/code didn't work/);
    expect(
      authErrorMessage({
        code: 'over_email_send_rate_limit',
        status: 429,
        message: 'For security purposes, you can only request this after 42 seconds.',
      }),
    ).toBe('Wait 42 seconds, then ask for another code.');
    expect(authErrorMessage({ code: 'over_email_send_rate_limit', status: 429, message: 'email rate limit exceeded' })).toMatch(
      /Too many sign-in emails/,
    );
    expect(authErrorMessage({ status: 429, message: 'Request rate limit reached' })).toMatch(/Too many tries/);
    expect(authErrorMessage({ code: 'email_address_invalid' })).toMatch(/doesn't look right/);
    expect(authErrorMessage({ code: 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY', cause: { name: 'NotAllowedError' } })).toMatch(
      /cancelled/,
    );
  });

  it('falls back to the original message, or a generic one', () => {
    expect(authErrorMessage({ message: 'Passkeys are disabled' })).toBe('Passkeys are disabled');
    expect(authErrorMessage(null)).toBe('Something went wrong. Try again.');
  });

  it('recognizes Face ID that was already set up', () => {
    expect(isAlreadyRegisteredError({ code: 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' })).toBe(true);
    expect(isAlreadyRegisteredError(null)).toBe(false);
  });
});
