export type StudioWorkspaceId = 'drafting' | 'modeling' | 'corridor' | 'rail' | 'sheets';

export interface StudioDrawingTab {
  id: string;
  filename: string;
  entityCount: number;
  isDirty: boolean;
}
