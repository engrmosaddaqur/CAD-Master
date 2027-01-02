import { useCallback, useRef, useState } from 'react';
import type { CadEntity } from '../engine/types';
import {
  SELECTION_TYPE_FILTER_OPTIONS,
  filterSelectableEntities,
  type SelectionTypeFilter,
} from '../engine/selectionSystem';

/**
 * Reusable selection filter & bulk-selection state hook extracted to help
 * decompose src/App.tsx while keeping ref-synced fast access for canvas events.
 */
export function useSelectionFilters() {
  const [selectionTypeFilter, setSelectionTypeFilterState] = useState<SelectionTypeFilter>('all');
  const selectionTypeFilterRef = useRef<SelectionTypeFilter>('all');

  const setSelectionTypeFilter = useCallback((next: SelectionTypeFilter) => {
    selectionTypeFilterRef.current = next;
    setSelectionTypeFilterState(next);
  }, []);

  const cycleSelectionFilter = useCallback((): { id: SelectionTypeFilter; label: string } => {
    const curIdx = SELECTION_TYPE_FILTER_OPTIONS.findIndex(
      (o) => o.id === selectionTypeFilterRef.current
    );
    const nextOpt =
      SELECTION_TYPE_FILTER_OPTIONS[(curIdx + 1) % SELECTION_TYPE_FILTER_OPTIONS.length];
    selectionTypeFilterRef.current = nextOpt.id;
    setSelectionTypeFilterState(nextOpt.id);
    return nextOpt;
  }, []);

  const computeSelectAllIds = useCallback((entities: readonly CadEntity[]): Set<string> => {
    const selectable = filterSelectableEntities(entities, selectionTypeFilterRef.current);
    return new Set(selectable.map((e) => e.id));
  }, []);

  const computeInvertIds = useCallback(
    (entities: readonly CadEntity[], currentSelected: ReadonlySet<string>): Set<string> => {
      const selectable = filterSelectableEntities(entities, selectionTypeFilterRef.current);
      const next = new Set<string>();
      for (const ent of selectable) {
        if (!currentSelected.has(ent.id)) next.add(ent.id);
      }
      return next;
    },
    []
  );

  return {
    selectionTypeFilter,
    selectionTypeFilterRef,
    setSelectionTypeFilter,
    cycleSelectionFilter,
    computeSelectAllIds,
    computeInvertIds,
  };
}
