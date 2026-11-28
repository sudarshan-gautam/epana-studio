import * as path from 'path';
import * as vscode from 'vscode';
import { getNonce } from '../utils/webviewUtils';

class PdfDocument implements vscode.CustomDocument {
  constructor(public readonly uri: vscode.Uri) {}
  dispose(): void {}
}

export class PdfEditorProvider implements vscode.CustomReadonlyEditorProvider<PdfDocument> {
  constructor(private readonly context: vscode.ExtensionContext) {}

  openCustomDocument(uri: vscode.Uri): PdfDocument {
    return new PdfDocument(uri);
  }

  async resolveCustomEditor(
    document: PdfDocument,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    const vendorRoot = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'vendor');
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [vendorRoot]
    };

    const pdfJsUri = webviewPanel.webview.asWebviewUri(vscode.Uri.joinPath(vendorRoot, 'pdf.min.mjs'));
    const pdfWorkerUri = webviewPanel.webview.asWebviewUri(vscode.Uri.joinPath(vendorRoot, 'pdf.worker.min.mjs'));
    const pdfLibUri = webviewPanel.webview.asWebviewUri(vscode.Uri.joinPath(vendorRoot, 'pdf-lib.min.js'));
    const nonce = getNonce();

    webviewPanel.webview.html = this.getHtml(webviewPanel.webview, nonce, pdfJsUri, pdfWorkerUri, pdfLibUri);

    webviewPanel.webview.onDidReceiveMessage(async (msg) => {
      if (msg.type === 'ready') {
        try {
          const bytes = await vscode.workspace.fs.readFile(document.uri);
          const base64 = Buffer.from(bytes).toString('base64');
          webviewPanel.webview.postMessage({
            type: 'loadPdf',
            data: base64,
            fileName: path.basename(document.uri.fsPath)
          });
        } catch (err) {
          webviewPanel.webview.postMessage({
            type: 'error',
            message: err instanceof Error ? err.message : String(err)
          });
        }
      } else if (msg.type === 'exportPdf' && typeof msg.data === 'string') {
        const parsed = path.parse(document.uri.fsPath);
        const defaultUri = vscode.Uri.file(path.join(parsed.dir, `${parsed.name}_annotated.pdf`));
        const saveUri = await vscode.window.showSaveDialog({
          defaultUri,
          filters: { 'PDF Files': ['pdf'] }
        });
        if (!saveUri) {
          return;
        }
        const outBytes = Buffer.from(msg.data, 'base64');
        await vscode.workspace.fs.writeFile(saveUri, outBytes);
        vscode.window.showInformationMessage(`Exported annotated PDF to ${path.basename(saveUri.fsPath)}`);
      }
    });
  }

  private getHtml(
    webview: vscode.Webview,
    nonce: string,
    pdfJsUri: vscode.Uri,
    pdfWorkerUri: vscode.Uri,
    pdfLibUri: vscode.Uri
  ): string {
    const csp = [
      `default-src 'none'`,
      `img-src ${webview.cspSource} data: blob:`,
      `style-src 'unsafe-inline' ${webview.cspSource}`,
      `script-src 'nonce-${nonce}' ${webview.cspSource}`,
      `worker-src ${webview.cspSource} blob:`,
      `connect-src ${webview.cspSource} data: blob:`
    ].join('; ');

    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DocView PDF</title>
  <style>
    :root {
      --bg: #1e1e1e;
      --bar: #252526;
      --bar2: #2d2d30;
      --border: #3c3c3c;
      --text: #e4e4e7;
      --muted: #a1a1aa;
      --accent: #2563eb;
      --accent-soft: rgba(37, 99, 235, 0.22);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; height: 100%; overflow: hidden;
      background: var(--bg); color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
    }
    .app { display: flex; flex-direction: column; height: 100vh; }
    .toolbar {
      display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
      padding: 6px 10px; background: var(--bar); border-bottom: 1px solid var(--border);
      user-select: none;
    }
    .toolbar.secondary { background: var(--bar2); }
    .group { display: inline-flex; align-items: center; gap: 4px; padding-right: 8px; border-right: 1px solid var(--border); }
    .group:last-child { border-right: none; padding-right: 0; }
    button, select, input[type="text"], input[type="number"] {
      background: #333338; color: var(--text); border: 1px solid #48484f;
      border-radius: 5px; padding: 4px 8px; font-size: 12px; outline: none;
    }
    button { cursor: pointer; display: inline-flex; align-items: center; gap: 4px; }
    button:hover { background: #3e3e46; }
    button.active { background: var(--accent); border-color: #60a5fa; color: #fff; }
    button.primary { background: #1d4ed8; border-color: #3b82f6; color: #fff; font-weight: 600; }
    button.primary:hover { background: #2563eb; }
    input[type="number"] { width: 52px; text-align: center; }
    input[type="text"] { width: 150px; }
    .swatch {
      width: 18px; height: 18px; border-radius: 50%; border: 2px solid transparent;
      padding: 0; cursor: pointer;
    }
    .swatch.active { border-color: #fff; box-shadow: 0 0 0 1px #000; }
    .spacer { flex: 1; }
    .main { display: flex; flex: 1; min-height: 0; }
    .sidebar {
      width: 190px; background: #1a1a1d; border-right: 1px solid var(--border);
      overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 10px;
    }
    .sidebar.hidden { display: none; }
    .thumb-item {
      display: flex; flex-direction: column; align-items: center; gap: 4px;
      padding: 6px; border-radius: 6px; cursor: pointer; border: 2px solid transparent;
    }
    .thumb-item:hover { background: #2a2a2f; }
    .thumb-item.active { border-color: var(--accent); background: var(--accent-soft); }
    .thumb-item canvas { max-width: 100%; height: auto; background: #fff; border-radius: 2px; }
    .viewer {
      flex: 1; overflow: auto; padding: 20px; display: flex; flex-direction: column;
      align-items: center; gap: 18px; background: #161618;
    }
    .viewer.theme-sepia { background: #2b241b; }
    .viewer.theme-sepia .pdf-canvas { filter: sepia(0.28) brightness(0.96); }
    .viewer.theme-dark { background: #0f1115; }
    .viewer.theme-dark .pdf-canvas { filter: invert(0.9) hue-rotate(180deg); }
    .page-wrap {
      position: relative; box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
      background: #fff; border-radius: 2px;
    }
    .pdf-canvas { display: block; }
    .draw-canvas {
      position: absolute; left: 0; top: 0; width: 100%; height: 100%;
      touch-action: none;
    }
    .sticky-layer {
      position: absolute; inset: 0; pointer-events: none;
    }
    .sticky-note {
      position: absolute; pointer-events: auto; min-width: 140px; max-width: 220px;
      background: #fef08a; color: #1f2937; border: 1px solid #eab308;
      border-radius: 6px; padding: 6px 8px; box-shadow: 0 4px 14px rgba(0,0,0,0.28);
      font-size: 12px;
    }
    .sticky-note-head {
      display: flex; justify-content: space-between; align-items: center;
      font-weight: 600; font-size: 10px; color: #854d0e; margin-bottom: 4px; cursor: move;
    }
    .sticky-note-del {
      border: none; background: transparent; color: #991b1b; cursor: pointer; padding: 0 2px; font-weight: 700;
    }
    .sticky-note textarea {
      width: 100%; min-height: 44px; border: none; background: transparent; resize: both;
      color: #111827; font: inherit; outline: none;
    }
    .status { color: var(--muted); font-size: 11px; }
    .search-hit {
      position: absolute; background: rgba(250, 204, 21, 0.42); border: 1px solid rgba(234, 179, 8, 0.9);
      pointer-events: none; border-radius: 2px;
    }
  </style>
</head>
<body>
  <div class="app">
    <div class="toolbar">
      <div class="group">
        <button id="toggleThumbs" class="active" title="Toggle Thumbnails">Thumbnails</button>
        <button id="prevPage">◀ Prev</button>
        <input id="pageInput" type="number" min="1" value="1" />
        <span id="pageCount" class="status">/ 0</span>
        <button id="nextPage">Next ▶</button>
      </div>
      <div class="group">
        <button id="zoomOut" title="Zoom Out">−</button>
        <select id="zoomMode">
          <option value="fit" selected>Fit Width</option>
          <option value="0.75">75%</option>
          <option value="1">100%</option>
          <option value="1.25">125%</option>
          <option value="1.5">150%</option>
          <option value="2">200%</option>
        </select>
        <button id="zoomIn" title="Zoom In">+</button>
      </div>
      <div class="group">
        <select id="paperTheme" title="Paper Theme">
          <option value="classic" selected>Classic Paper</option>
          <option value="sepia">Warm Sepia</option>
          <option value="dark">Dark Invert</option>
        </select>
      </div>
      <div class="group">
        <input id="searchInput" type="text" placeholder="Search PDF text..." />
        <button id="searchBtn">Find</button>
        <span id="searchStatus" class="status"></span>
      </div>
      <div class="spacer"></div>
      <button id="exportBtn" class="primary">Export PDF...</button>
    </div>

    <div class="toolbar secondary">
      <div class="group">
        <button class="tool-btn active" data-tool="select">Select</button>
        <button class="tool-btn" data-tool="pen">Draw Pen</button>
        <button class="tool-btn" data-tool="highlight">Highlight</button>
        <button class="tool-btn" data-tool="note">Sticky Note</button>
        <button class="tool-btn" data-tool="eraser">Eraser</button>
        <button id="clearAllBtn">Clear All</button>
      </div>
      <div class="group" id="colorGroup">
        <button class="swatch active" data-color="#2563eb" style="background:#2563eb"></button>
        <button class="swatch" data-color="#ef4444" style="background:#ef4444"></button>
        <button class="swatch" data-color="#16a34a" style="background:#16a34a"></button>
        <button class="swatch" data-color="#eab308" style="background:#eab308"></button>
        <button class="swatch" data-color="#a855f7" style="background:#a855f7"></button>
        <button class="swatch" data-color="#111827" style="background:#111827"></button>
      </div>
      <div class="group">
        <span class="status">Thickness:</span>
        <select id="thicknessSelect">
          <option value="2">2px</option>
          <option value="4" selected>4px</option>
          <option value="8">8px</option>
          <option value="14">14px</option>
        </select>
      </div>
      <div class="spacer"></div>
      <span id="statusText" class="status">Loading PDF...</span>
    </div>

    <div class="main">
      <div id="sidebar" class="sidebar"></div>
      <div id="viewer" class="viewer"></div>
    </div>
  </div>

  <script nonce="${nonce}" src="${pdfLibUri}"></script>
  <script nonce="${nonce}" type="module">
    import * as pdfjsLib from '${pdfJsUri}';
    pdfjsLib.GlobalWorkerOptions.workerSrc = '${pdfWorkerUri}';

    const vscode = acquireVsCodeApi();
    const viewer = document.getElementById('viewer');
    const sidebar = document.getElementById('sidebar');
    const pageInput = document.getElementById('pageInput');
    const pageCountEl = document.getElementById('pageCount');
    const zoomModeEl = document.getElementById('zoomMode');
    const statusText = document.getElementById('statusText');
    const searchStatus = document.getElementById('searchStatus');

    let pdfDoc = null;
    let rawPdfBytes = null;
    let currentPage = 1;
    let currentTool = 'select';
    let currentColor = '#2563eb';
    let currentThickness = 4;

    // Per-page annotations stored in normalized [0..1] coordinates
    // strokes: [{ tool: 'pen'|'highlight', color, thickness, points: [{x, y}] }]
    // notes: [{ id, x, y, text }]
    const annotations = new Map();
    const pageWraps = new Map();

    function getPageAnn(pageNum) {
      if (!annotations.has(pageNum)) {
        annotations.set(pageNum, { strokes: [], notes: [] });
      }
      return annotations.get(pageNum);
    }

    function base64ToUint8Array(b64) {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }

    function uint8ArrayToBase64(bytes) {
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(bin);
    }

    function getScale(page) {
      const mode = zoomModeEl.value;
      const vp1 = page.getViewport({ scale: 1 });
      if (mode === 'fit') {
        const avail = Math.max(320, viewer.clientWidth - 60);
        return avail / vp1.width;
      }
      return parseFloat(mode) || 1.0;
    }

    function redrawAnnotations(pageNum) {
      const wrap = pageWraps.get(pageNum);
      if (!wrap) return;
      const drawCanvas = wrap.querySelector('.draw-canvas');
      const ctx = drawCanvas.getContext('2d');
      ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);

      const ann = getPageAnn(pageNum);
      for (const s of ann.strokes) {
        if (s.points.length === 0) continue;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = s.tool === 'highlight' ? 0.35 : 1.0;
        ctx.lineWidth = (s.tool === 'highlight' ? Math.max(12, s.thickness * 3) : s.thickness) * (drawCanvas.width / 800);
        ctx.beginPath();
        ctx.moveTo(s.points[0].x * drawCanvas.width, s.points[0].y * drawCanvas.height);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * drawCanvas.width, s.points[i].y * drawCanvas.height);
        }
        if (s.points.length === 1) {
          ctx.lineTo(s.points[0].x * drawCanvas.width + 0.1, s.points[0].y * drawCanvas.height + 0.1);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    function renderNotes(pageNum) {
      const wrap = pageWraps.get(pageNum);
      if (!wrap) return;
      const layer = wrap.querySelector('.sticky-layer');
      layer.innerHTML = '';
      const ann = getPageAnn(pageNum);
      for (const note of ann.notes) {
        const el = document.createElement('div');
        el.className = 'sticky-note';
        el.style.left = (note.x * 100) + '%';
        el.style.top = (note.y * 100) + '%';

        const head = document.createElement('div');
        head.className = 'sticky-note-head';
        head.innerHTML = '<span>Note</span>';
        const del = document.createElement('button');
        del.className = 'sticky-note-del';
        del.textContent = '×';
        del.onclick = () => {
          ann.notes = ann.notes.filter((n) => n.id !== note.id);
          renderNotes(pageNum);
        };
        head.appendChild(del);

        const ta = document.createElement('textarea');
        ta.value = note.text;
        ta.placeholder = 'Write note...';
        ta.oninput = () => { note.text = ta.value; };

        el.appendChild(head);
        el.appendChild(ta);
        layer.appendChild(el);
      }
    }

    function attachCanvasEvents(pageNum, drawCanvas) {
      let drawing = false;
      let activeStroke = null;

      function getNormPos(ev) {
        const rect = drawCanvas.getBoundingClientRect();
        return {
          x: Math.min(1, Math.max(0, (ev.clientX - rect.left) / rect.width)),
          y: Math.min(1, Math.max(0, (ev.clientY - rect.top) / rect.height))
        };
      }

      function eraseAt(pos) {
        const ann = getPageAnn(pageNum);
        const tol = 0.025;
        const before = ann.strokes.length;
        ann.strokes = ann.strokes.filter((s) =>
          !s.points.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < tol)
        );
        if (ann.strokes.length !== before) redrawAnnotations(pageNum);
      }

      drawCanvas.addEventListener('pointerdown', (ev) => {
        if (currentTool === 'select') return;
        const pos = getNormPos(ev);
        if (currentTool === 'note') {
          const ann = getPageAnn(pageNum);
          ann.notes.push({ id: Date.now() + Math.random(), x: pos.x, y: pos.y, text: '' });
          renderNotes(pageNum);
          return;
        }
        if (currentTool === 'eraser') {
          drawing = true;
          drawCanvas.setPointerCapture(ev.pointerId);
          eraseAt(pos);
          return;
        }
        drawing = true;
        drawCanvas.setPointerCapture(ev.pointerId);
        activeStroke = {
          tool: currentTool,
          color: currentColor,
          thickness: currentThickness,
          points: [pos]
        };
        getPageAnn(pageNum).strokes.push(activeStroke);
        redrawAnnotations(pageNum);
      });

      drawCanvas.addEventListener('pointermove', (ev) => {
        if (!drawing) return;
        const pos = getNormPos(ev);
        if (currentTool === 'eraser') {
          eraseAt(pos);
          return;
        }
        if (activeStroke) {
          activeStroke.points.push(pos);
          redrawAnnotations(pageNum);
        }
      });

      const endDraw = () => { drawing = false; activeStroke = null; };
      drawCanvas.addEventListener('pointerup', endDraw);
      drawCanvas.addEventListener('pointercancel', endDraw);
    }

    async function renderAllPages() {
      if (!pdfDoc) return;
      viewer.innerHTML = '';
      pageWraps.clear();
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const page = await pdfDoc.getPage(p);
        const scale = getScale(page);
        const cssVp = page.getViewport({ scale });
        const renderVp = page.getViewport({ scale: scale * dpr });

        const wrap = document.createElement('div');
        wrap.className = 'page-wrap';
        wrap.dataset.page = String(p);
        wrap.style.width = cssVp.width + 'px';
        wrap.style.height = cssVp.height + 'px';

        const pdfCanvas = document.createElement('canvas');
        pdfCanvas.className = 'pdf-canvas';
        pdfCanvas.width = Math.floor(renderVp.width);
        pdfCanvas.height = Math.floor(renderVp.height);
        pdfCanvas.style.width = cssVp.width + 'px';
        pdfCanvas.style.height = cssVp.height + 'px';

        const drawCanvas = document.createElement('canvas');
        drawCanvas.className = 'draw-canvas';
        drawCanvas.width = pdfCanvas.width;
        drawCanvas.height = pdfCanvas.height;
        drawCanvas.style.cursor = currentTool === 'select' ? 'default' : 'crosshair';

        const stickyLayer = document.createElement('div');
        stickyLayer.className = 'sticky-layer';

        wrap.appendChild(pdfCanvas);
        wrap.appendChild(drawCanvas);
        wrap.appendChild(stickyLayer);
        viewer.appendChild(wrap);
        pageWraps.set(p, wrap);

        await page.render({ canvasContext: pdfCanvas.getContext('2d'), viewport: renderVp }).promise;
        attachCanvasEvents(p, drawCanvas);
        redrawAnnotations(p);
        renderNotes(p);
      }
      statusText.textContent = pdfDoc.numPages + ' page(s) ready';
    }

    async function renderThumbnails() {
      sidebar.innerHTML = '';
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const page = await pdfDoc.getPage(p);
        const vp = page.getViewport({ scale: 0.24 });
        const item = document.createElement('div');
        item.className = 'thumb-item' + (p === 1 ? ' active' : '');
        item.dataset.page = String(p);
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        const label = document.createElement('span');
        label.className = 'status';
        label.textContent = 'Page ' + p;
        item.appendChild(canvas);
        item.appendChild(label);
        item.onclick = () => scrollToPage(p);
        sidebar.appendChild(item);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      }
    }

    function scrollToPage(p) {
      const clamped = Math.max(1, Math.min(pdfDoc?.numPages || 1, p));
      currentPage = clamped;
      pageInput.value = String(clamped);
      const wrap = pageWraps.get(clamped);
      if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
      sidebar.querySelectorAll('.thumb-item').forEach((el) => {
        el.classList.toggle('active', Number(el.dataset.page) === clamped);
      });
    }

    // Toolbar handlers
    document.getElementById('toggleThumbs').onclick = (e) => {
      sidebar.classList.toggle('hidden');
      e.currentTarget.classList.toggle('active', !sidebar.classList.contains('hidden'));
    };
    document.getElementById('prevPage').onclick = () => scrollToPage(currentPage - 1);
    document.getElementById('nextPage').onclick = () => scrollToPage(currentPage + 1);
    pageInput.onchange = () => scrollToPage(Number(pageInput.value));
    zoomModeEl.onchange = () => renderAllPages();
    document.getElementById('zoomIn').onclick = () => {
      const vals = ['0.75', '1', '1.25', '1.5', '2'];
      const idx = vals.indexOf(zoomModeEl.value);
      zoomModeEl.value = idx === -1 ? '1.25' : vals[Math.min(vals.length - 1, idx + 1)];
      renderAllPages();
    };
    document.getElementById('zoomOut').onclick = () => {
      const vals = ['0.75', '1', '1.25', '1.5', '2'];
      const idx = vals.indexOf(zoomModeEl.value);
      zoomModeEl.value = idx === -1 ? '0.75' : vals[Math.max(0, idx - 1)];
      renderAllPages();
    };
    document.getElementById('paperTheme').onchange = (e) => {
      viewer.classList.remove('theme-sepia', 'theme-dark');
      if (e.target.value === 'sepia') viewer.classList.add('theme-sepia');
      if (e.target.value === 'dark') viewer.classList.add('theme-dark');
    };

    document.querySelectorAll('.tool-btn').forEach((btn) => {
      btn.onclick = () => {
        currentTool = btn.dataset.tool;
        document.querySelectorAll('.tool-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.querySelectorAll('.draw-canvas').forEach((c) => {
          c.style.cursor = currentTool === 'select' ? 'default' : 'crosshair';
        });
      };
    });

    document.querySelectorAll('.swatch').forEach((sw) => {
      sw.onclick = () => {
        currentColor = sw.dataset.color;
        document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
        sw.classList.add('active');
      };
    });

    document.getElementById('thicknessSelect').onchange = (e) => {
      currentThickness = Number(e.target.value) || 4;
    };

    document.getElementById('clearAllBtn').onclick = () => {
      annotations.clear();
      for (const p of pageWraps.keys()) {
        redrawAnnotations(p);
        renderNotes(p);
      }
    };

    document.getElementById('searchBtn').onclick = async () => {
      if (!pdfDoc) return;
      const q = document.getElementById('searchInput').value.trim().toLowerCase();
      document.querySelectorAll('.search-hit').forEach((el) => el.remove());
      if (!q) { searchStatus.textContent = ''; return; }
      let hits = 0;
      let firstPage = null;
      for (let p = 1; p <= pdfDoc.numPages; p++) {
        const page = await pdfDoc.getPage(p);
        const tc = await page.getTextContent();
        const wrap = pageWraps.get(p);
        const vp = page.getViewport({ scale: getScale(page) });
        for (const item of tc.items) {
          if (item.str && item.str.toLowerCase().includes(q)) {
            hits++;
            if (firstPage === null) firstPage = p;
            if (wrap) {
              const tx = pdfjsLib.Util.transform(vp.transform, item.transform);
              const box = document.createElement('div');
              box.className = 'search-hit';
              box.style.left = tx[4] + 'px';
              box.style.top = (tx[5] - Math.abs(tx[3])) + 'px';
              box.style.width = Math.max(16, item.width * vp.scale) + 'px';
              box.style.height = Math.max(12, Math.abs(tx[3]) + 4) + 'px';
              wrap.appendChild(box);
            }
          }
        }
      }
      searchStatus.textContent = hits ? hits + ' match(es)' : 'No matches';
      if (firstPage !== null) scrollToPage(firstPage);
    };

    document.getElementById('exportBtn').onclick = async () => {
      if (!rawPdfBytes || !window.PDFLib) return;
      statusText.textContent = 'Exporting annotated PDF...';
      try {
        const { PDFDocument, rgb } = window.PDFLib;
        const outDoc = await PDFDocument.load(rawPdfBytes);
        const pages = outDoc.getPages();

        for (let i = 0; i < pages.length; i++) {
          const pageNum = i + 1;
          const ann = annotations.get(pageNum);
          if (!ann) continue;
          const wrap = pageWraps.get(pageNum);
          if (!wrap) continue;

          if (ann.strokes.length > 0) {
            const drawCanvas = wrap.querySelector('.draw-canvas');
            const pngUrl = drawCanvas.toDataURL('image/png');
            const pngBytes = base64ToUint8Array(pngUrl.split(',')[1]);
            const pngImg = await outDoc.embedPng(pngBytes);
            const { width, height } = pages[i].getSize();
            pages[i].drawImage(pngImg, { x: 0, y: 0, width, height });
          }

          for (const note of ann.notes) {
            if (!note.text.trim()) continue;
            const { width, height } = pages[i].getSize();
            const nx = note.x * width;
            const ny = height - note.y * height - 16;
            pages[i].drawRectangle({
              x: nx, y: ny - 24, width: 150, height: 34,
              color: rgb(0.996, 0.941, 0.541), borderColor: rgb(0.917, 0.702, 0.031), borderWidth: 1
            });
            pages[i].drawText(note.text.slice(0, 80), {
              x: nx + 6, y: ny - 8, size: 9, color: rgb(0.1, 0.1, 0.1)
            });
          }
        }

        const outBytes = await outDoc.save();
        vscode.postMessage({ type: 'exportPdf', data: uint8ArrayToBase64(outBytes) });
        statusText.textContent = 'Exported!';
      } catch (err) {
        statusText.textContent = 'Export failed: ' + err.message;
      }
    };

    window.addEventListener('message', async (ev) => {
      const msg = ev.data;
      if (msg.type === 'loadPdf') {
        rawPdfBytes = base64ToUint8Array(msg.data);
        pdfDoc = await pdfjsLib.getDocument({ data: rawPdfBytes.slice() }).promise;
        pageCountEl.textContent = '/ ' + pdfDoc.numPages;
        pageInput.max = String(pdfDoc.numPages);
        await renderAllPages();
        renderThumbnails();
      } else if (msg.type === 'error') {
        statusText.textContent = 'Error: ' + msg.message;
      }
    });

    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
  }
}
