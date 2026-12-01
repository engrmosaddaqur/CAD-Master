# CAD MASTER — Professional Cross-Platform 2D CAD Software

**CAD MASTER** is a genuine, precision-based 2D Computer-Aided Design & Drafting application inspired by the classic AutoCAD 2007 workspace, engineered on a shared TypeScript computational geometry core for **Windows Desktop (.EXE)**, **Android Smartphones**, **Android Tablets**, and **Web**.

## Architecture

- **Shared CAD Core (`src/engine/`)**:
  - `types.ts`: Strongly typed 2D CAD entity model (Line, Polyline, XLine, Ray, MLine, Circle, Arc, Ellipse, Rect, Polygon, Spline, Point, Hatch, Text, MText, BlockRef, Associative Dimension, Leader).
  - `math.ts`: Computational geometry, segment/circle intersections, tangents, fillet/chamfer, trim/extend, offset, stretch, mirror, rotate, scale, explode/join, grips, and associative dimension sync.
  - `snapping.ts`: Precision OSNAP (Endpoint, Midpoint, Center, Node, Quadrant, Intersection, Perpendicular, Tangent, Nearest, Extension), Grid Snap, Ortho, Polar Tracking, and OTRACK.
  - `commands.ts`: Full CAD command dictionary, classic aliases (`L`, `PL`, `C`, `A`, `REC`, `M`, `CO`, `RO`, `TR`, `EX`, `F`, `DLI`, `Z`, `U`, etc.), and Cartesian/Polar/Relative coordinate parser (`@100<45`, `500,250`).
  - `renderer.ts`: High-DPI Canvas 2D renderer supporting Model Space, Paper Space layouts (`Layout1`, `Layout2`), adaptive grid, UCS icon, linetypes, lineweights, hatches, grips, and Window/Crossing selection boxes.
  - `dxf.ts`: Native `.cadmaster` serializer and real ASCII DXF (AC1015) parser/exporter with compatibility warnings.
  - `pdfPrint.ts`: Pure TypeScript Vector PDF 1.4 plot generator (`A4`–`A0`, Landscape/Portrait, Color/Monochrome, Lineweights).
  - `storage.ts`: Offline autosave, crash recovery snapshots, and recent files persistence.
- **Platform Targets**:
  - **Windows Desktop**: `electron/` + `electron-builder.yml` (`CAD-Master-Setup.exe`, `CAD-Master-Portable.exe`).
  - **Android Phone & Tablet**: `capacitor.config.ts` (`CAD-Master-Android.apk`, `CAD-Master-Android.aab`) with adaptive touch UI, pinch-to-zoom, two-finger pan, and offset touch crosshair mode.

## Quick Start

```bash
npm install
npm run dev      # Launch interactive CAD workspace on http://localhost:3000
npm test         # Run unit & integration test suites
npm run lint     # TypeScript type-check
npm run build    # Production web bundle in dist/
```

## Documentation

- [User Manual](docs/USER_MANUAL.md)
- [Supported File Formats & DWG Policy](docs/FILE_FORMATS.md)
- [Known Limitations & Compatibility](docs/KNOWN_LIMITATIONS.md)
