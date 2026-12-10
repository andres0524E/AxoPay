import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  safeJsonParse,
  sanitizeText,
  toFriendlyAuthError,
  toFriendlySyncError,
} from './security';

describe('security utilities', () => {
  it('strips ASCII control characters and enforces max length', () => {
    expect(sanitizeText('  Hola\u0000\u0007 Mundo  ', 10)).toBe('Hola Mundo');
    expect(sanitizeText('1234567890abcdef', 8)).toBe('12345678');
  });

  it('escapes HTML special characters safely', () => {
    expect(escapeHtml('<script>alert("x")</script> & \'test\'')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
    );
  });

  it('strips prototype-pollution keys and enforces max size in safeJsonParse', () => {
    const malicious = '{"name":"ok","__proto__":{"admin":true},"constructor":{"x":1},"nested":{"prototype":"bad","val":2}}';
    const parsed = safeJsonParse(malicious) as Record<string, unknown>;
    expect(parsed.name).toBe('ok');
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(parsed, 'constructor')).toBe(false);
    expect(
      Object.prototype.hasOwnProperty.call(
        parsed.nested as Record<string, unknown>,
        'prototype'
      )
    ).toBe(false);

    const oversized = JSON.stringify({ data: 'a'.repeat(600_000) });
    expect(() => safeJsonParse(oversized)).toThrow();
  });

  it('returns generic user-safe error messages without exposing backend internals', () => {
    expect(toFriendlyAuthError('Invalid login credentials')).not.toContain('credentials');
    expect(toFriendlyAuthError('Email rate limit exceeded')).toContain('Demasiados intentos');
    expect(toFriendlySyncError()).not.toContain('axopay_user_state');
  });
});
