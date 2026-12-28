export interface GroupInput {
  name: string;
  slug: string;
}

export type GroupErrors = Partial<Record<keyof GroupInput, string>>;

/** 規則與資料庫的 create_group 相同。 */
export function validateGroup({ name, slug }: GroupInput): GroupErrors {
  const errors: GroupErrors = {};
  const length = [...name.trim()].length;
  if (length === 0) errors.name = '請輸入場名';
  else if (length > 30) errors.name = '場名最多 30 個字';
  if (!/^[a-z0-9-]{3,30}$/.test(slug)) {
    errors.slug = '請用 3 到 30 個小寫英文、數字或連字號';
  }
  return errors;
}
