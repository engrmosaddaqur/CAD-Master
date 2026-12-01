# Known Limitations & Compatibility

1. **Binary `.dwg` Files**: Direct binary `.dwg` import/export is intentionally disabled unless integrated with a licensed ODA Drawings SDK module in native desktop builds. Use ASCII `.dxf` for AutoCAD/BricsCAD/LibreCAD interoperability.
2. **2D Drafting Scope**: CAD MASTER is a dedicated 2D orthographic CAD engine; 3D solids (`3DSOLID`, `MESH`) in external DXF files are flagged as unsupported during import.
3. **Browser Storage Limits**: Web autosave recovery and recent files use browser `localStorage`; very large drawings (>4MB JSON) should be saved directly to disk via **Save (.cadmaster)** or **Export DXF**.
4. **Electron & Android Packaging**: Native `.exe`, `.apk`, and `.aab` artifacts are built cleanly via the GitHub Actions workflows in `.github/workflows/` (`windows-build.yml` and `android-build.yml`) on Windows and Android SDK runners.
