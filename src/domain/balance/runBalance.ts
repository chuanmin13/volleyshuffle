import type { BalanceRequest, BalanceResponse } from './balance.worker';

/** 在 Web Worker 執行分隊，避免畫面凍結。 */
export function runBalance(request: BalanceRequest) {
  return new Promise<Extract<BalanceResponse, { elapsedMs: number }>>(
    (resolve, reject) => {
      const worker = new Worker(new URL('./balance.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<BalanceResponse>) => {
        worker.terminate();
        if ('error' in event.data) reject(new Error(event.data.error));
        else resolve(event.data);
      };
      worker.onerror = (event) => {
        worker.terminate();
        reject(new Error(event.message || '分隊計算失敗'));
      };
      worker.postMessage(request);
    },
  );
}
