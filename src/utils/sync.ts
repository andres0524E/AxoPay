import { createInitialState } from '../data/seed';
import type { FinanceState } from '../types/finance';

export type InitialSyncAction =
  | 'upload_local'
  | 'download_cloud'
  | 'conflict'
  | 'noop';

function canonicalComparablePayload(state: FinanceState): string {
  const {
    updatedAtISO: _updatedAt,
    theme: _theme,
    version: _version,
    ...rest
  } = state;
  return JSON.stringify(rest);
}

export function hasUserModifiedState(state: FinanceState): boolean {
  if (state.updatedAtISO) return true;
  const seed = createInitialState();
  return canonicalComparablePayload(state) !== canonicalComparablePayload(seed);
}

export function statesHaveSameData(a: FinanceState, b: FinanceState): boolean {
  return canonicalComparablePayload(a) === canonicalComparablePayload(b);
}

export function decideInitialSyncAction(
  localState: FinanceState,
  cloudState: FinanceState | null
): InitialSyncAction {
  if (!cloudState) {
    // La nube está vacía: subir SIEMPRE los datos locales (nunca se pierden los datos del iPhone)
    return 'upload_local';
  }

  if (statesHaveSameData(localState, cloudState)) {
    return 'noop';
  }

  if (!hasUserModifiedState(localState)) {
    // Dispositivo nuevo sin cambios propios: descargar lo que ya está en la nube
    return 'download_cloud';
  }

  // Ambos dispositivos tienen datos distintos modificados: preguntar al usuario
  return 'conflict';
}
