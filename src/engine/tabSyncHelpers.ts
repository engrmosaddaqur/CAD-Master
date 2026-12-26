/**
 * CAD Master — Pure Tab & Document Workspace Appearance Sync Helpers.
 * Centralizes dual doc/tabs updates so Studio workspace background color
 * and contrast-matched crosshair color never drift between active doc and tabs.
 */
export interface BgConfigurableDoc {
  settings: {
    backgroundColor: string;
    crosshairColor?: string;
  };
}

export interface BgConfigurableTab<TDoc extends BgConfigurableDoc = BgConfigurableDoc> {
  id: string;
  doc: TDoc;
}

export function applyWorkspaceBgToDoc<TDoc extends BgConfigurableDoc>(
  doc: TDoc,
  backgroundColor: string,
  crosshairColor?: string
): TDoc {
  const sameBg = doc.settings.backgroundColor === backgroundColor;
  const sameCrosshair =
    crosshairColor === undefined || doc.settings.crosshairColor === crosshairColor;
  if (sameBg && sameCrosshair) {
    return doc;
  }
  return {
    ...doc,
    settings: {
      ...doc.settings,
      backgroundColor,
      ...(crosshairColor !== undefined ? { crosshairColor } : {}),
    },
  };
}

export function applyWorkspaceBgToTabs<
  TDoc extends BgConfigurableDoc,
  TTab extends BgConfigurableTab<TDoc>,
>(tabs: TTab[], backgroundColor: string, crosshairColor?: string): TTab[] {
  let changed = false;
  const next = tabs.map((tab) => {
    const updatedDoc = applyWorkspaceBgToDoc(tab.doc, backgroundColor, crosshairColor);
    if (updatedDoc === tab.doc) return tab;
    changed = true;
    return {
      ...tab,
      doc: updatedDoc,
    };
  });
  return changed ? next : tabs;
}
