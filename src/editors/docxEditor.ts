import * as path from 'path';
import * as mammoth from 'mammoth';
import * as vscode from 'vscode';
import { buildBaseCsp, escapeHtml, getNonce } from '../utils/webviewUtils';

class DocxDocument implements vscode.CustomDocument {
  constructor(public readonly uri: vscode.Uri) {}
  dispose(): void {}
}

export class DocxEditorProvider implements vscode.CustomReadonlyEditorProvider<DocxDocument> {
  openCustomDocument(uri: vscode.Uri): DocxDocument {
    return new DocxDocument(uri);
  }

  async resolveCustomEditor(document: DocxDocument, webviewPanel: vscode.WebviewPanel): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    const nonce = getNonce();

    try {
      const bytes = await vscode.workspace.fs.readFile(document.uri);
      const result = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
      const fileName = path.basename(document.uri.fsPath);
      webviewPanel.webview.html = this.getHtml(webviewPanel.webview, nonce, fileName, result.value);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      webviewPanel.webview.html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:24px;color:#ef4444;">Failed to open DOCX: ${escapeHtml(msg)}</body></html>`;
    }
  }

  private getHtml(webview: vscode.Webview, nonce: string, fileName: string, bodyHtml: string): string {
    const csp = buildBaseCsp(webview, nonce);
    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fileName)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; background: #18181b; color: #e4e4e7;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .bar {
      position: sticky; top: 0; z-index: 10;
      display: flex; align-items: center; justify-content: space-between;
      padding: 8px 16px; background: #252526; border-bottom: 1px solid #3c3c3c;
      font-size: 12px;
    }
    .bar button {
      background: #333338; color: #e4e4e7; border: 1px solid #48484f;
      border-radius: 5px; padding: 4px 10px; cursor: pointer;
    }
    .bar button:hover { background: #3e3e46; }
    .container { padding: 28px 16px; display: flex; justify-content: center; }
    .page {
      width: 100%; max-width: 820px; background: #ffffff; color: #18181b;
      padding: 48px 56px; border-radius: 4px; box-shadow: 0 8px 30px rgba(0,0,0,0.45);
      line-height: 1.65; font-size: 14px;
    }
    body.dark-paper .page { background: #1e1e22; color: #e4e4e7; }
    .page img { max-width: 100%; height: auto; }
    .page table { border-collapse: collapse; width: 100%; margin: 14px 0; }
    .page th, .page td { border: 1px solid #d4d4d8; padding: 6px 10px; text-align: left; }
    body.dark-paper .page th, body.dark-paper .page td { border-color: #3f3f46; }
  </style>
</head>
<body>
  <div class="bar">
    <span><strong>DOCX</strong> · ${escapeHtml(fileName)}</span>
    <div>
      <button id="toggleTheme">Toggle Dark Paper</button>
    </div>
  </div>
  <div class="container">
    <article class="page">${bodyHtml}</article>
  </div>
  <script nonce="${nonce}">
    document.getElementById('toggleTheme').onclick = () => {
      document.body.classList.toggle('dark-paper');
    };
  </script>
</body>
</html>`;
  }
}
