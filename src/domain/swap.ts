import type { SlotInput } from './roster';

/** 交換兩個位置的人，隊伍和位置編號不變。補位也可以交換。 */
export function swapSlots<T extends SlotInput>(slots: T[], a: number, b: number): T[] {
  const first = slots.find((slot) => slot.slotNo === a);
  const second = slots.find((slot) => slot.slotNo === b);
  if (!first || !second) return slots;
  const place = (slot: T, target: T): T => ({
    ...slot,
    slotNo: target.slotNo,
    draftTeam: target.draftTeam,
  });
  return slots.map((slot) => {
    if (slot === first) return place(second, first);
    if (slot === second) return place(first, second);
    return slot;
  });
}

/** 把一個位置換成另一個人，或改為補位。原本的綁定不會轉移。 */
export function replaceSlot<T extends SlotInput>(
  slots: T[],
  slotNo: number,
  person: Partial<Omit<T, keyof SlotInput>> & { playerId: string | null },
): T[] {
  return slots.map((slot) =>
    slot.slotNo === slotNo ? { ...slot, ...person, bindGroup: null } : slot,
  );
}

/** 只剩 1 人的綁定組。 */
export function getLoneBindings(slots: SlotInput[]): number[] {
  const groups = slots.flatMap((slot) => slot.bindGroup ?? []);
  return groups.filter((group) => groups.indexOf(group) === groups.lastIndexOf(group));
}

/** 成員分散在不同隊的綁定組。 */
export function getBrokenBindings(slots: SlotInput[]): number[] {
  const teams = new Map<number, Set<number>>();
  for (const { bindGroup, draftTeam } of slots) {
    if (bindGroup === null) continue;
    teams.set(bindGroup, (teams.get(bindGroup) ?? new Set()).add(draftTeam));
  }
  return [...teams].filter(([, set]) => set.size > 1).map(([group]) => group);
}

export function clearBindings<T extends SlotInput>(slots: T[], groups: number[]): T[] {
  return slots.map((slot) =>
    slot.bindGroup !== null && groups.includes(slot.bindGroup)
      ? { ...slot, bindGroup: null }
      : slot,
  );
}
