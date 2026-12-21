import type { CogoPointEntry, DrawingDocument, HorizontalAlignmentData } from './types';

function escXml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports COGO points, horizontal alignments, and vertical profiles to standard LandXML 1.2.
 */
export function exportDocumentToLandXml(doc: DrawingDocument): string {
  const now = new Date().toISOString();
  const units = doc.settings?.units === 'ft' ? 'Imperial' : 'Metric';
  const unitTag =
    units === 'Imperial'
      ? '<Imperial linearUnit="foot" elevationUnit="foot" areaUnit="squareFoot" volumeUnit="cubicYard" />'
      : '<Metric linearUnit="meter" elevationUnit="meter" areaUnit="squareMeter" volumeUnit="cubicMeter" />';

  const cogoPoints = doc.cogoPoints || [];
  const cgPointsXml = cogoPoints.length
    ? `<CgPoints>\n${cogoPoints
        .map(
          (p, i) =>
            `    <CgPoint name="${escXml(String(p.pointNumber || i + 1))}" desc="${escXml(p.code || '')}">${p.northing.toFixed(4)} ${p.easting.toFixed(4)} ${p.elevation.toFixed(4)}</CgPoint>`
        )
        .join('\n')}\n  </CgPoints>`
    : '';

  const alignments = doc.civilAlignments || [];
  const alignmentsXml = alignments.length
    ? `<Alignments>\n${alignments
        .map((aln) => {
          const segs: string[] = [];
          for (let i = 0; i < aln.pis.length - 1; i++) {
            const p1 = aln.pis[i];
            const p2 = aln.pis[i + 1];
            segs.push(
              `        <Line><Start>${p1.y.toFixed(4)} ${p1.x.toFixed(4)}</Start><End>${p2.y.toFixed(4)} ${p2.x.toFixed(4)}</End></Line>`
            );
          }
          const matchingProf = doc.civilProfiles?.find((pr) => pr.alignmentId === aln.id);
          const profXml = matchingProf?.pvis?.length
            ? `      <Profile name="${escXml(matchingProf.name)}">\n        <ProfAlign name="${escXml(matchingProf.name)}">\n${matchingProf.pvis
                .map((pv) => `          <PVI>${pv.station.toFixed(3)} ${pv.elevation.toFixed(4)}</PVI>`)
                .join('\n')}\n        </ProfAlign>\n      </Profile>\n`
            : '';
          return `    <Alignment name="${escXml(aln.name)}" staStart="${aln.startChainage}">\n      <CoordGeom>\n${segs.join('\n')}\n      </CoordGeom>\n${profXml}    </Alignment>`;
        })
        .join('\n')}\n  </Alignments>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2" date="${now.slice(0, 10)}" time="${now.slice(11, 19)}" readOnly="false">
  <Units>${unitTag}</Units>
  <Application name="CAD MASTER Studio" version="2.0" />
  <Project name="${escXml(doc.metadata?.filename || 'CAD_MASTER_Project')}" />
  ${cgPointsXml}
  ${alignmentsXml}
</LandXML>`;
}

export interface LandXmlImportSummary {
  cogoPoints: CogoPointEntry[];
  alignments: HorizontalAlignmentData[];
}

/**
 * Parses COGO points and alignments from LandXML 1.2 text (works in both browser and Node).
 */
export function importLandXml(xmlText: string): LandXmlImportSummary {
  const cogoPoints: CogoPointEntry[] = [];
  const cgRe = /<CgPoint[^>]*name="([^"]*)"[^>]*?(?:desc="([^"]*)")?[^>]*>([^<]+)<\/CgPoint>/gi;
  let m: RegExpExecArray | null;
  let ptIdx = 1;
  while ((m = cgRe.exec(xmlText)) !== null) {
    const nums = m[3].trim().split(/\s+/).map(Number);
    if (nums.length >= 2 && nums.every(Number.isFinite)) {
      // LandXML uses Northing Easting Elevation order
      const parsedPtNum = Number(m[1]);
      cogoPoints.push({
        id: `cogo_xml_${ptIdx}`,
        pointNumber: Number.isFinite(parsedPtNum) && parsedPtNum > 0 ? parsedPtNum : ptIdx,
        easting: nums[1],
        northing: nums[0],
        elevation: nums[2] ?? 0,
        code: m[2] || 'LandXML',
      });
      ptIdx++;
    }
  }

  const alignments: HorizontalAlignmentData[] = [];
  const alnRe = /<Alignment[^>]*name="([^"]*)"[^>]*?(?:staStart="([^"]*)")?[^>]*>([\s\S]*?)<\/Alignment>/gi;
  let aIdx = 1;
  while ((m = alnRe.exec(xmlText)) !== null) {
    const body = m[3];
    const lineRe = /<Line>\s*<Start>([^<]+)<\/Start>\s*<End>([^<]+)<\/End>\s*<\/Line>/gi;
    const pis: HorizontalAlignmentData['pis'] = [];
    let lm: RegExpExecArray | null;
    while ((lm = lineRe.exec(body)) !== null) {
      const s = lm[1].trim().split(/\s+/).map(Number);
      const e = lm[2].trim().split(/\s+/).map(Number);
      if (pis.length === 0 && s.length >= 2) {
        pis.push({ x: s[1], y: s[0], radius: 0, spiralLength: 0 });
      }
      if (e.length >= 2) {
        pis.push({ x: e[1], y: e[0], radius: 0, spiralLength: 0 });
      }
    }
    if (pis.length >= 2) {
      alignments.push({
        id: `aln_xml_${aIdx++}`,
        name: m[1] || `Alignment ${aIdx - 1}`,
        startChainage: Number(m[2]) || 0,
        stationInterval: 20,
        designSpeedKmh: 80,
        gaugeMm: 1676,
        maxCantMm: 150,
        pis,
        createdAt: new Date().toISOString(),
      });
    }
  }

  return { cogoPoints, alignments };
}
