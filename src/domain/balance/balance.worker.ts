import { balanceTeams } from './balance';
import type { BalanceInput, BalanceResult, Slot } from './types';

export interface BalanceRequest {
  input: BalanceInput;
  exclude?: Slot[][];
}

export type BalanceResponse =
  | { result: BalanceResult; elapsedMs: number }
  | { error: string };

self.onmessage = (event: MessageEvent<BalanceRequest>) => {
  const { input, exclude } = event.data;
  let response: BalanceResponse;
  try {
    const startedAt = performance.now();
    const result = balanceTeams(input, { exclude });
    response = { result, elapsedMs: performance.now() - startedAt };
  } catch (error) {
    response = { error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(response);
};
