import { useState } from 'react';
import { runBalance } from '../domain/balance/runBalance';
import type { BalanceResult } from '../domain/balance/types';
import { createDemoInput, type Scenario } from './demo';

const SCENARIOS: { id: Scenario; label: string }[] = [
  { id: 'plain', label: '一般分隊' },
  { id: 'bound', label: '小安、怡君綁定，1 個補位' },
  { id: 'worst', label: '最慢情況（全部組合）' },
];
const TEAM_NAMES = ['甲隊', '乙隊', '丙隊'];

/** 階段 1 的測試頁，用來在實機確認分隊結果和速度。 */
export function App() {
  const [scenario, setScenario] = useState<Scenario>('plain');
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState('');
  const [output, setOutput] = useState<{ result: BalanceResult; elapsedMs: number }>();
  const result = output?.result;

  async function handleRun() {
    setIsRunning(true);
    setError('');
    try {
      const exclude = result?.ok ? result.teams : undefined;
      setOutput(await runBalance({ input: createDemoInput(scenario), exclude }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '分隊計算失敗');
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <main>
      <h1>VolleyShuffle</h1>
      <p>分隊測試頁，名單為假資料。</p>

      <fieldset disabled={isRunning}>
        <legend>情境</legend>
        {SCENARIOS.map(({ id, label }) => (
          <label key={id}>
            <input
              type="radio"
              name="scenario"
              checked={scenario === id}
              onChange={() => {
                setScenario(id);
                setOutput(undefined);
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <button type="button" onClick={handleRun} disabled={isRunning}>
        {isRunning ? '分隊中…' : result ? '重新分隊' : '開始分隊'}
      </button>
      {error && <p role="alert">{error}</p>}

      <div aria-live="polite">
        {result && !result.ok && <p>綁定的人數排不進三隊，請調整綁定。</p>}
        {output && result?.ok && (
          <>
            <p>
              耗時 {Math.round(output.elapsedMs)} 毫秒，積分差距{' '}
              {Math.round(result.pointSpread)}，重複同隊 {result.repeatedPairs} 對
            </p>
            {result.genderLimitedByBinding && <p>因綁定，女生無法平均分配。</p>}
            {result.teams.map((team, index) => (
              <section key={TEAM_NAMES[index]}>
                <h2>{TEAM_NAMES[index]}</h2>
                <p>{team.map((slot) => slot.playerId ?? '補位').join('、')}</p>
              </section>
            ))}
          </>
        )}
      </div>
    </main>
  );
}
