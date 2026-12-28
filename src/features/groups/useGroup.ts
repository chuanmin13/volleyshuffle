import { useOutletContext } from 'react-router';
import type { Group } from './groupsApi';

/** 目前網址所屬的場，只能在 GroupLayout 底下使用。 */
export function useGroup(): Group {
  return useOutletContext<Group>();
}
