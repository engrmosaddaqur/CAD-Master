# CAD MASTER Supported File Formats

## Native Format: `.cadmaster`
Lossless JSON-based CAD schema (`version: 1.0.0`) storing:
- Full 2D entity geometry, layers, linetypes, lineweights, and transparency
- Named block definitions and block insertions
- Associative dimension references and Dimension/Text styles
- Paper Space layouts (`Layout1`, `Layout2`) and Title Block metadata
- Drafting settings, units, and grid/snap parameters

## Interoperability: ASCII `.dxf` (AC1015)
CAD MASTER implements a bi-directional ASCII DXF parser and exporter supporting:
- `HEADER` (`$ACADVER`, `$INSUNITS`)
- `TABLES` (`LAYER` colors via ACI mapping, visibility, freeze/lock flags, linetypes)
- `BLOCKS` (`BLOCK` / `ENDBLK` definitions)
- `ENTITIES` (`LINE`, `LWPOLYLINE`, legacy `POLYLINE`/`VERTEX`, `CIRCLE`, `ARC`, `ELLIPSE`, `POINT`, `TEXT`, `MTEXT`, `SPLINE`, `HATCH`, `INSERT`, `DIMENSION`, `XLINE`, `RAY`, `LEADER`)

Unsupported entity types encountered during import/export are never silently dropped — CAD MASTER logs explicit warnings and entity counts in the conversion report.

## Binary `.dwg` Policy
Proprietary binary `.dwg` files require a separately licensed ODA Drawings SDK (or Teigha/RealDWG native module) for direct parsing/writing. Because no proprietary ODA license is bundled in the open-source runtime, CAD MASTER does **not** claim direct binary `.dwg` read/write and instead provides clear compatibility notices recommending `.dxf` (AC1015) or `.cadmaster` exchange.
