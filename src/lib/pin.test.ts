import { describe, expect, it } from 'vitest';
import { authErrorMessage, cleanPin, isAlreadyRegisteredError, isSamePinError, pinProblem } from './pin';

describe('cleanPin', () => {
  it('keeps up to six digits and drops everything else', () => {
    expect(cleanPin('12a3 4-5')).toBe('12345');
    expect(cleanPin('12345678')).toBe('123456');
    expect(cleanPin('')).toBe('');
  });
});

describe('pinProblem', () => {
  it.each(['246810', '135792', '908172', '112358', '000123'])('accepts %s', (pin) => {
    expect(pinProblem(pin)).toBeNull();
  });

  it.each([
    ['12345', 'Use exactly 6 digits.'],
    ['1234567', 'Use exactly 6 digits.'],
    ['12345a', 'Use exactly 6 digits.'],
    ['', 'Use exactly 6 digits.'],
  ])('rejects %s as the wrong shape', (pin, message) => {
    expect(pinProblem(pin)).toBe(message);
  });

  it.each(['000000', '777777'])('rejects one repeated digit (%s)', (pin) => {
    expect(pinProblem(pin)).toMatch(/one digit/);
  });

  it.each(['123456', '654321', '789012', '890123', '210987'])('rejects counting up or down (%s)', (pin) => {
    expect(pinProblem(pin)).toMatch(/counting/);
  });
});

describe('authErrorMessage', () => {
  it('explains the errors people actually hit', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toMatch(/doesn't match/);
    expect(authErrorMessage({ status: 429, message: 'Request rate limit reached' })).toMatch(/Too many tries/);
    expect(authErrorMessage({ code: 'reauthentication_needed' })).toMatch(/email link/);
    expect(authErrorMessage({ code: 'ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY', cause: { name: 'NotAllowedError' } })).toMatch(
      /cancelled/,
    );
  });

  it('falls back to the original message, or a generic one', () => {
    expect(authErrorMessage({ message: 'Passkeys are disabled' })).toBe('Passkeys are disabled');
    expect(authErrorMessage(null)).toBe('Something went wrong. Try again.');
  });

  it('recognizes errors that count as success', () => {
    expect(isSamePinError({ code: 'same_password' })).toBe(true);
    expect(isSamePinError({ code: 'invalid_credentials' })).toBe(false);
    expect(isAlreadyRegisteredError({ code: 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' })).toBe(true);
    expect(isAlreadyRegisteredError(null)).toBe(false);
  });
});
