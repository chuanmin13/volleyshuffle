import { useState } from 'react';

/** 狀態同時存在這支手機，重新整理也不會消失。parse 負責檢查讀回的內容。 */
export function useStoredState<T>(key: string, parse: (text: string | null) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      return parse(localStorage.getItem(key));
    } catch {
      return parse(null);
    }
  });

  function update(next: T) {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // 無法儲存時（例如無痕模式），只是重新整理後要重來
    }
  }

  function clear() {
    try {
      localStorage.removeItem(key);
    } catch {
      // 同上，留著也不影響功能
    }
  }

  return { value, update, clear };
}
