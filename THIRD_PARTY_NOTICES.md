# Third-Party Open Source Notices & Acknowledgements

CAD MASTER incorporates and builds upon the following open-source software projects. We gratefully acknowledge their authors and contributors.

---

## DWG / DXF Parsing & CAD Viewer Ecosystem

### GNU LibreDWG
- **License**: GNU General Public License v3.0 or later (`GPL-3.0-or-later`)
- **Project**: https://www.gnu.org/software/libredwg/
- **Role in CAD MASTER**: Underlying open-source C library for reading AutoCAD DWG/DXF binary drawing structures (R13–R2018+).

### @mlightcad/libredwg-web
- **Version**: `^0.9.7`
- **License**: GNU General Public License v3.0 (`GPL-3.0`)
- **Author / Project**: MLightCAD — https://github.com/mlightcad/libredwg-web
- **Role in CAD MASTER**: WebAssembly build and TypeScript wrapper around GNU LibreDWG, executed inside an isolated Web Worker (`src/viewer/parser/viewerParserWorker.ts`) for non-blocking client-side DWG and DXF file parsing.

### @mlightcad/cad-viewer
- **License**: MIT License
- **Author / Project**: MLightCAD — https://github.com/mlightcad/cad-viewer
- **Role in CAD MASTER**: Open-source architectural reference for modern web-based CAD viewing ergonomics (paper/model backdrop contrast adaptation, multi-line annotation handling, layer inspection, and entity mapping).

---

## Core Runtime, UI & Build Dependencies

| Package | Version | License | Role |
| --- | --- | --- | --- |
| **React** / **React DOM** | `^19.0.1` | MIT | Application UI framework |
| **Three.js** | `^0.187.0` | MIT | 3D viewport and geometry engine |
| **Tailwind CSS** | `^4.3.3` | MIT | Utility-first styling framework |
| **Vite** | `^8.3.0` | MIT | Dev server and production bundler |
| **Electron** | `35.7.5` | MIT | Windows desktop application shell |
| **Capacitor** | `^7.6.11` | MIT | Android mobile/tablet runtime shell |
| **Motion** | `^12.23.24` | MIT | Motion utilities |
| **Lucide Icons** | `^0.546.0` | ISC | Iconography (outside Studio shell) |
| **Express** | `^4.21.2` | MIT | Local runtime server utilities |
| **Plus Jakarta Sans** | — | SIL OFL 1.1 | Primary UI typeface |
| **JetBrains Mono** | — | SIL OFL 1.1 | Monospace coordinate and command typeface |

---

## License Compliance Note

Because `@mlightcad/libredwg-web` and GNU LibreDWG are distributed under **GPL-3.0**, CAD MASTER isolates the WebAssembly parser inside a dedicated Web Worker (`src/viewer/parser/viewerParserWorker.ts`) and clearly attributes GNU LibreDWG and `@mlightcad/libredwg-web` inside both the Read-Only DWG Viewer and the main Studio **Help → Open Source Acknowledgements…** dialog. Corresponding source code for the upstream LibreDWG packages is publicly available at the repository links above.
