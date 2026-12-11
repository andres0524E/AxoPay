import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  safeJsonParse,
  sanitizeText,
  toFriendlyAuthError,
  toFriendlySyncError,
} from './security';
import { validateAndSanitizeState } from './stateValidator';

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

  it('strictly validates and whitelists FinanceState fields, ranges, enums, and dates', () => {
    const dirty = {
      version: 99,
      theme: 'light',
      cycleLabel: '  Diciembre\u0000 – Enero  ',
      lastClosedMonthKey: '2026-13',
      updatedAtISO: 'not-a-date',
      weeklyIncome: -500,
      totalWeeks: 99,
      currentWeekIndex: 50,
      unknownInjectedField: { admin: true },
      cards: {
        bbva: { id: 'bbva', name: 'BBVA', cutoffDay: 99, paymentDay: 0 },
        nu: { id: 'nu', name: 'Nu', cutoffDay: 28, paymentDay: 8 },
      },
      subscriptions: [
        {
          id: 'sub$1!@#',
          name: 'Netflix\u0007',
          amount: Number.POSITIVE_INFINITY,
          card: 'hacked',
          chargeDays: [45, 8, 8, 1],
          brand: 'evil-brand',
          active: 'yes',
        },
      ],
      installments: [
        {
          id: 'msi-1',
          name: 'Laptop',
          monthlyAmount: 500.555,
          currentPayment: 99,
          totalPayments: 12,
          card: 'nu',
          chargeDay: 40,
          brand: 'amazon',
          active: true,
        },
      ],
      monthlyPurchases: [
        {
          id: 'p-1',
          name: 'Regalo',
          grossAmount: 250,
          creditAmount: Number.NaN,
          card: 'invalid-card',
          dateISO: '2026-02-31',
          brand: 'shopping',
        },
      ],
      adjustments: [
        {
          id: 'a-1',
          title: 'Bono',
          amount: 100,
          kind: 'unknown_kind',
          card: 'bbva',
          weekIndex: 999,
          dateISO: '2026-12-10',
        },
      ],
      weeks: [
        { index: 0, label: 'Hacked', savedAmount: -10, status: 'invalid' },
        { index: 1, label: 'Sem 2', savedAmount: 300, status: 'skipped' },
      ],
      cashExpenses: [
        {
          id: 'c-1',
          concept: 'Tacos',
          amount: 80,
          category: 'HackerCat',
          dateISO: '2026-12-10',
          weekIndex: -4,
        },
      ],
      history: Array.from({ length: 150 }, (_, i) => ({
        id: `h-${i}`,
        label: 'Ciclo Enero – Febrero',
        closedAtISO: '2026-12-10',
        totalGrossDebt: 100,
        guardaditoApplied: 0,
        totalSaved: 100,
        totalCashSpent: 20,
        completedInstallments: ['Item A'],
      })),
    };

    const clean = validateAndSanitizeState(dirty);
    expect(clean.version).toBe(2);
    expect('unknownInjectedField' in clean).toBe(false);
    expect(clean.lastClosedMonthKey).toBeUndefined();
    expect(clean.updatedAtISO).toBeUndefined();
    expect(clean.weeklyIncome).toBe(0);
    expect(clean.totalWeeks).toBe(12);
    expect(clean.currentWeekIndex).toBe(11);
    expect(clean.cards.bbva.cutoffDay).toBe(31);
    expect(clean.cards.bbva.paymentDay).toBe(1);

    expect(clean.subscriptions[0]).toEqual({
      id: 'sub1',
      name: 'Netflix',
      amount: 0,
      card: 'bbva',
      chargeDays: [1, 8],
      brand: 'none',
      note: undefined,
      active: true,
    });

    expect(clean.installments[0]).toMatchObject({
      monthlyAmount: 500.56,
      currentPayment: 12,
      totalPayments: 12,
      chargeDay: 31,
      brand: 'amazon',
    });

    expect(clean.monthlyPurchases[0]).toMatchObject({
      creditAmount: 0,
      card: 'nu',
    });
    expect(clean.monthlyPurchases[0].dateISO).not.toBe('2026-02-31');

    expect(clean.adjustments[0]).toMatchObject({
      kind: 'income_debt',
      card: undefined,
      weekIndex: 11,
    });

    expect(clean.weeks[0]).toMatchObject({
      label: 'Sem 1',
      savedAmount: 0,
      status: 'pending',
    });
    expect(clean.weeks[1]).toMatchObject({
      label: 'Sem 2',
      savedAmount: 0,
      status: 'skipped',
    });

    expect(clean.cashExpenses[0]).toMatchObject({
      category: 'Otros',
      weekIndex: 0,
    });

    expect(clean.history).toHaveLength(120);
    expect(clean.history[0].label).toBe('Enero – Febrero');
  });
});
