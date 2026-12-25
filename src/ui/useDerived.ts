import { useMemo } from 'react';
import { derive, type Derived } from '../shared/stats';
import { useStore } from '../store';

/** Records, PR counts and per-exercise history, recomputed when workouts change. */
export function useDerived(): Derived {
  const { workouts, exercises, settings } = useStore();
  return useMemo(() => derive([...workouts.values()], exercises, settings.gymScope), [workouts, exercises, settings.gymScope]);
}
