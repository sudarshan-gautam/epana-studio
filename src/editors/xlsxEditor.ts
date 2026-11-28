import * as path from 'path';
import * as XLSX from 'xlsx';
import * as vscode from 'vscode';
import { buildBaseCsp, escapeHtml, getNonce } from '../utils/webviewUtils';

class XlsxDocument implements vscode.CustomDocument {
  constructor(public readonly uri: vscode.Uri) {}
  dispose(): void {}
}

export class XlsxEditorProvider implements vscode.CustomReadonlyEditorProvider<XlsxDocument> {
  openCustomDocument(uri: vscode.Uri): XlsxDocument {
    return new XlsxDocument(uri);
  }

  async resolveCustomEditor(document: XlsxDocument, webviewPanel: vscode.WebviewPanel): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    const nonce = getNonce();

    try {
      const bytes = await vscode.workspace.fs.readFile(document.uri);
      const wb = XLSX.read(Buffer.from(bytes), { type: 'buffer' });
      const sheets: Record<string, unknown[][]> = {};
      for (const name of wb.SheetNames) {
        const ws = wb.Sheets[name];
        sheets[name] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as unknown[][];
      }
      const fileName = path.basename(document.uri.fsPath);
      webviewPanel.webview.html = this.getHtml(webviewPanel.webview, nonce, fileName, wb.SheetNames, sheets);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      webviewPanel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:24px;color:#ef4444;">Failed to open spreadsheet: ${escapeHtml(msg)}</body></html>`;
    }
  }

  private getHtml(
    webview: vscode.Webview,
    nonce: string,
    fileName: string,
    sheetNames: string[],
    sheets: Record<string, unknown[][]>
  ): string {
    const csp = buildBaseCsp(webview, nonce);
    const payload = JSON.stringify({ sheetNames, sheets }).replace(/</g, '\\u003c');
    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fileName)}</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; height: 100%; overflow: hidden;
      background: #1e1e1e; color: #e4e4e7;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
    }
    .app { display: flex; flex-direction: column; height: 100vh; }
    .bar {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
      padding: 8px 12px; background: #252526; border-bottom: 1px solid #3c3c3c;
    }
    .tabs { display: flex; gap: 4px; flex-wrap: wrap; }
    .tab {
      background: #333338; color: #e4e4e7; border: 1px solid #48484f;
      border-radius: 5px; padding: 4px 10px; cursor: pointer;
    }
    .tab.active { background: #2563eb; border-color: #60a5fa; color: #fff; }
    input[type="text"] {
      margin-left: auto; background: #333338; color: #e4e4e7;
      border: 1px solid #48484f; border-radius: 5px; padding: 4px 8px; width: 200px;
    }
    .grid-wrap { flex: 1; overflow: auto; }
    table { border-collapse: collapse; width: max-content; min-width: 100%; }
    th, td {
      border: 1px solid #333338; padding: 6px 10px; text-align: left;
      white-space: nowrap; max-width: 340px; overflow: hidden; text-overflow: ellipsis;
    }
    thead th {
      position: sticky; top: 0; z-index: 2; background: #2d2d30; font-weight: 600;
    }
    tbody tr:nth-child(even) { background: #232327; }
    tbody tr:hover { background: rgba(37, 99, 235, 0.18); }
  </style>
</head>
<body>
  <div class="app">
    <div class="bar">
      <strong>${escapeHtml(fileName)}</strong>
      <div id="tabs" class="tabs"></div>
      <span id="meta" style="color:#a1a1aa"></span>
      <input id="filter" type="text" placeholder="Filter rows..." />
    </div>
    <div class="grid-wrap">
      <table id="grid"></table>
    </div>
  </div>
  <script nonce="${nonce}">
    const DATA = ${payload};
    const tabsEl = document.getElementById('tabs');
    const gridEl = document.getElementById('grid');
    const metaEl = document.getElementById('meta');
    const filterEl = document.getElementById('filter');
    let activeSheet = DATA.sheetNames[0] || '';

    function renderSheet() {
      const rows = DATA.sheets[activeSheet] || [];
      const q = filterEl.value.trim().toLowerCase();
      const header = rows[0] || [];
      const bodyRows = rows.slice(1).filter((r) =>
        !q || r.some((c) => String(c).toLowerCase().includes(q))
      );

      gridEl.innerHTML = '';
      const thead = document.createElement('thead');
      const htr = document.createElement('tr');
      const idxTh = document.createElement('th');
      idxTh.textContent = '#';
      htr.appendChild(idxTh);
      header.forEach((cell) => {
        const th = document.createElement('th');
        th.textContent = String(cell ?? '');
        htr.appendChild(th);
      });
      thead.appendChild(htr);
      gridEl.appendChild(thead);

      const tbody = document.createElement('tbody');
      bodyRows.forEach((row, i) => {
        const tr = document.createElement('tr');
        const idxTd = document.createElement('td');
        idxTd.textContent = String(i + 1);
        idxTd.style.color = '#71717a';
        tr.appendChild(idxTd);
        for (let c = 0; c < Math.max(header.length, row.length); c++) {
          const td = document.createElement('td');
          td.textContent = String(row[c] ?? '');
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
      gridEl.appendChild(tbody);
      metaEl.textContent = bodyRows.length + ' row(s)';
    }

    DATA.sheetNames.forEach((name) => {
      const btn = document.createElement('button');
      btn.className = 'tab' + (name === activeSheet ? ' active' : '');
      btn.textContent = name;
      btn.onclick = () => {
        activeSheet = name;
        tabsEl.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.textContent === name));
        renderSheet();
      };
      tabsEl.appendChild(btn);
    });

    filterEl.oninput = renderSheet;
    renderSheet();
  </script>
</body>
</html>`;
  }
}
