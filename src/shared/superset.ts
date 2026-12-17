import { uid, type EntryExercise } from './model';

/**
 * Supersets are runs of neighbouring exercises sharing a supersetGroup. After any reorder
 * or removal, this drops the group from anything no longer next to a partner, so a group
 * is always one contiguous run of two or more.
 */
export function normalizeSupersets(list: EntryExercise[]): EntryExercise[] {
  const seen = new Set<string>();
  return list.map((e, i) => {
    const g = e.supersetGroup;
    if (!g) return e;
    const prevSame = list[i - 1]?.supersetGroup === g;
    const nextSame = list[i + 1]?.supersetGroup === g;
    // A group id that already ended earlier in the list starts a fresh group here.
    if (!prevSame && seen.has(g)) {
      if (!nextSame) return { ...e, supersetGroup: undefined };
      const fresh = uid();
      let j = i;
      while (list[j]?.supersetGroup === g) {
        list[j] = { ...list[j], supersetGroup: fresh };
        j++;
      }
      seen.add(fresh);
      return list[i];
    }
    seen.add(g);
    if (!prevSame && !nextSame) return { ...e, supersetGroup: undefined };
    return e;
  });
}

/** Put `moving` directly after `target` and make them one superset (joining target's if it has one). */
export function mergeInto(list: EntryExercise[], movingId: string, targetId: string): EntryExercise[] {
  if (movingId === targetId) return list;
  const moving = list.find((e) => e.id === movingId);
  if (!moving) return list;
  const rest = list.filter((e) => e.id !== movingId);
  const ti = rest.findIndex((e) => e.id === targetId);
  if (ti < 0) return list;
  const target = rest[ti];
  const g = target.supersetGroup ?? uid();
  // Insert after the last member of the target's group.
  let end = ti;
  while (target.supersetGroup && rest[end + 1]?.supersetGroup === target.supersetGroup) end++;
  const out = [...rest];
  out[ti] = { ...target, supersetGroup: g };
  for (let k = ti; k <= end; k++) out[k] = { ...out[k], supersetGroup: g };
  out.splice(end + 1, 0, { ...moving, supersetGroup: g });
  return normalizeSupersets(out);
}

export interface SupersetInfo {
  label: string; // A, B, C ...
  color: number; // 0..3
  index: number; // position in the group
  count: number;
}

/** Label and colour for each grouped entry, by order of appearance. */
export function supersetInfo(list: EntryExercise[]): Map<string, SupersetInfo> {
  const out = new Map<string, SupersetInfo>();
  const groups: string[] = [];
  for (const e of list) if (e.supersetGroup && !groups.includes(e.supersetGroup)) groups.push(e.supersetGroup);
  for (const g of groups) {
    const members = list.filter((e) => e.supersetGroup === g);
    const n = groups.indexOf(g);
    members.forEach((m, index) => out.set(m.id, { label: String.fromCharCode(65 + (n % 26)), color: n % 4, index, count: members.length }));
  }
  return out;
}
