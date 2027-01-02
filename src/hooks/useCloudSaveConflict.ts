import { useCallback, useState } from 'react';
import { detectRevisionConflict, type ConflictReport } from '../engine/syncQueue';

/**
 * Tracks optimistic-locking revision conflicts when saving shared cloud drawings.
 */
export function useCloudSaveConflict() {
  const [activeConflict, setActiveConflict] = useState<ConflictReport | null>(null);

  const checkRevision = useCallback(
    (input: {
      docKey: string;
      filename: string;
      baseRevision: number;
      localRevision: number;
      remoteRevision: number;
    }): ConflictReport => {
      const report = detectRevisionConflict(input, input.remoteRevision);
      setActiveConflict(report.hasConflict ? report : null);
      return report;
    },
    []
  );

  const clearConflict = useCallback(() => setActiveConflict(null), []);

  return {
    activeConflict,
    checkRevision,
    clearConflict,
  };
}
