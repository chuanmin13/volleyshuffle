import {
  DEFAULT_TOLERANCE,
  DEFAULT_WEIGHTS,
  type BalanceInput,
  type Slot,
} from '../domain/balance/types';

const NAMES = [
  '小安', '阿哲', '小宇', '建宏', '小凱', '怡君',
  '大維', '阿翔', '柏翰', '小傑', '志明', '雅婷',
  '阿豪', '冠宇', '小鈞', '俊傑', '阿倫', '佳玲',
];
const FEMALES = ['怡君', '雅婷', '佳玲'];

export type Scenario = 'plain' | 'bound' | 'worst';

/** 階段 1 的示範資料，假設已打完第一輪。姓名皆為虛構。 */
export function createDemoInput(scenario: Scenario): BalanceInput {
  const slots = NAMES.map((name, index): Slot => {
    if (scenario === 'bound' && index === 17) {
      return { playerId: null, gender: null, points: 0, setsPlayed: 0, bindGroup: null };
    }
    return {
      playerId: name,
      gender: FEMALES.includes(name) ? 'F' : 'M',
      points: [50, 43, 47][Math.floor(index / 6)],
      setsPlayed: 2,
      bindGroup: scenario === 'bound' && [0, 5].includes(index) ? 1 : null,
    };
  });
  return {
    slots,
    // worst：沒有同隊紀錄可用來提早排除，會檢查全部組合。
    history:
      scenario === 'worst'
        ? []
        : [[NAMES.slice(0, 6), NAMES.slice(6, 12), NAMES.slice(12)]],
    completedSets: 2,
    weights: DEFAULT_WEIGHTS,
    tolerance: DEFAULT_TOLERANCE,
  };
}
