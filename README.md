<div align="center">

<img src="media/icon.png" alt="ePana Studio Icon" width="96" height="96" />

# ePana Studio

**ePana Studio by Sudarshan Gautam — PDF, Office & Markdown**

An all-in-one, 100% local, privacy-friendly document viewer, PDF annotator, and live preview suite for **VS Code** and **Open VSX** compatible IDEs.

[![Version](https://img.shields.io/badge/version-1.0.0-2563eb.svg)](https://github.com/sudarshan-gautam/epana-studio)
[![License: MIT](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)
[![VS Code](https://img.shields.io/badge/VS%20Code-%3E%3D1.85.0-7c3aed.svg)](https://code.visualstudio.com/)
[![Local & Private](https://img.shields.io/badge/security-100%25%20local%20%26%20private-0ea5e9.svg)](#privacy--security)

</div>

---

## Supported Formats

| Format | Extensions | Capabilities |
| :--- | :--- | :--- |
| **PDF** | `.pdf` | High-DPI rendering, thumbnails, search, pen, highlight, sticky notes, eraser, paper themes, **Export Annotated PDF** |
| **Word** | `.docx` | Clean document reader with headings, tables, lists, embedded images, and Dark Paper toggle |
| **Spreadsheets** | `.xlsx`, `.xls`, `.csv` | Multi-sheet tabs, sticky column headers, and instant row filtering |
| **Markdown** | `.md` | Split, Preview Only, and Source Only modes synced live with the editor |
| **HTML** | `.html`, `.htm` | Multi-viewport live preview (**Desktop 100%**, **Tablet 768px**, **Mobile 390px**) |

---

## Key Features

### PDF Viewer & Annotator
- Powered by **PDF.js** for crisp, HiDPI page rendering with a collapsible **Thumbnails** sidebar.
- **Navigation & Zoom:** Page jump input, Previous/Next controls, `Fit Width`, and `75%`–`200%` zoom presets.
- **Paper Themes:** Switch between **Classic Paper**, **Warm Sepia**, and **Dark Invert**.
- **In-Page Search:** Highlight matching text across all pages.
- **Annotation Tools:** `Select`, `Draw Pen`, `Highlight`, `Sticky Note`, `Eraser`, `Clear All`, 6 color swatches, and adjustable stroke thickness (`2px`–`14px`).
- **Export Annotated PDF:** Flattens your drawings, highlights, and sticky notes directly into a new PDF file via `pdf-lib`.

### Office, Markdown & Web Previews
- **Word (`.docx`):** Styled reading view with light/dark paper toggle.
- **Spreadsheets (`.xlsx`, `.xls`, `.csv`):** Fast workbook sheet switcher and real-time row filter.
- **Markdown (`.md`):** Synchronized live preview and source editing with one-click save.
- **HTML (`.html`, `.htm`):** Sandboxed live preview with responsive Desktop, Tablet, and Mobile width toggles.

---

## Usage

- **`.pdf`, `.docx`, `.xlsx`, `.xls`, `.csv`** open automatically in **ePana Studio**.
- **`.md` and `.html` / `.htm`**: Click the **Eye (`ePana Studio: Open in Viewer`)** icon in the editor title bar, or right-click the file → **Open With...** → **ePana Studio**.

---

## Development & Build

```bash
# Install dependencies
npm install

# Typecheck & bundle
npm run typecheck
npm run build

# Package .vsix
npm run package
```

---

## Privacy & Security

All document parsing, rendering, annotation, and PDF export run **100% locally** inside your editor. No files or telemetry are ever sent to external servers.

---

## Author

**Sudarshan Gautam** (`SudarshanGautam`)  
GitHub: [@sudarshan-gautam](https://github.com/sudarshan-gautam)

## License

[MIT](LICENSE) © 2026 Sudarshan Gautam
