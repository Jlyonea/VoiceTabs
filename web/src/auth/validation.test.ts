import { describe, expect, it } from 'vitest';
import { safeReturnUrl, validateDisplayName, validatePassword } from './validation';

describe('account validation', () => {
  it('checks the password length and confirmation', () => {
    expect(validatePassword('1234567', '1234567')).toMatch(/8 caracteres/);
    expect(validatePassword('12345678', '12345679')).toMatch(/confirmação/);
    expect(validatePassword('12345678', '12345678')).toBeNull();
  });

  it('checks the display name', () => {
    expect(validateDisplayName('   ')).not.toBeNull();
    expect(validateDisplayName('x'.repeat(61))).not.toBeNull();
    expect(validateDisplayName(' João ')).toBeNull();
  });

  it('only accepts internal return URLs', () => {
    expect(safeReturnUrl('/admin?x=1')).toBe('/admin?x=1');
    expect(safeReturnUrl(null)).toBe('/');
    expect(safeReturnUrl('https://evil.example')).toBe('/');
    expect(safeReturnUrl('//evil.example')).toBe('/');
    expect(safeReturnUrl('/\\evil.example')).toBe('/');
  });
});
