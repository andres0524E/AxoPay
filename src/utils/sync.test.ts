import { describe, expect, it } from 'vitest';
import { createInitialState } from '../data/seed';
import { decideInitialSyncAction, hasUserModifiedState } from './sync';

describe('cloud sync migration safety', () => {
  it('treats untouched seed state as unmodified', () => {
    const seed = createInitialState();
    expect(hasUserModifiedState(seed)).toBe(false);
  });

  it('always uploads local device data when cloud has no record yet', () => {
    const deviceState = createInitialState();
    deviceState.cashExpenses.push({
      id: 'cash-1',
      concept: 'Café',
      amount: 65,
      category: 'Antojos',
      dateISO: '2026-12-10',
      weekIndex: 0,
    });
    deviceState.updatedAtISO = '2026-12-10T10:00:00.000Z';

    expect(hasUserModifiedState(deviceState)).toBe(true);
    expect(decideInitialSyncAction(deviceState, null)).toBe('upload_local');
  });

  it('downloads cloud data onto a fresh unmodified device (e.g. PC)', () => {
    const freshPc = createInitialState();
    const cloudState = createInitialState();
    cloudState.weeklyIncome = 1500;
    cloudState.updatedAtISO = '2026-12-10T10:00:00.000Z';

    expect(decideInitialSyncAction(freshPc, cloudState)).toBe('download_cloud');
  });

  it('returns noop when local and cloud hold identical user data', () => {
    const local = createInitialState();
    local.weeklyIncome = 1400;
    const cloud = createInitialState();
    cloud.weeklyIncome = 1400;
    cloud.theme = 'light';

    expect(decideInitialSyncAction(local, cloud)).toBe('noop');
  });

  it('returns conflict when both local and cloud were modified differently', () => {
    const local = createInitialState();
    local.weeklyIncome = 1400;
    local.updatedAtISO = '2026-12-10T11:00:00.000Z';

    const cloud = createInitialState();
    cloud.weeklyIncome = 1600;
    cloud.updatedAtISO = '2026-12-10T10:00:00.000Z';

    expect(decideInitialSyncAction(local, cloud)).toBe('conflict');
  });
});
