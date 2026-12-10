const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

export function sanitizeText(value: unknown, maxLength = 80): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLength);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripForbiddenKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripForbiddenKeys);
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      clean[key] = stripForbiddenKeys(val);
    }
    return clean;
  }
  return value;
}

export function safeJsonParse(raw: string, maxBytes = 512_000): unknown {
  if (typeof raw !== 'string') {
    throw new Error('Formato inválido.');
  }
  const byteLength = new TextEncoder().encode(raw).byteLength;
  if (byteLength > maxBytes) {
    throw new Error('El archivo excede el tamaño máximo permitido (500 KB).');
  }
  const parsed: unknown = JSON.parse(raw);
  return stripForbiddenKeys(parsed);
}

export function toFriendlyAuthError(raw?: string): string {
  if (!raw) return 'No se pudo iniciar sesión. Verifica tus credenciales.';
  const lower = raw.toLowerCase();
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Demasiados intentos. Espera un momento antes de volver a intentar.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'No hay conexión con el servidor de autenticación.';
  }
  return 'Credenciales inválidas o acceso no autorizado.';
}

export function toFriendlySyncError(): string {
  return 'No se pudo sincronizar en este momento. Tus datos locales están a salvo.';
}
