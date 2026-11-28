import * as vscode from 'vscode';
import { buildBaseCsp, getNonce } from '../utils/webviewUtils';

export class HtmlPreviewProvider implements vscode.CustomTextEditorProvider {
  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    const nonce = getNonce();
    webviewPanel.webview.html = this.getHtml(webviewPanel.webview, nonce);

    const pushHtml = () => {
      webviewPanel.webview.postMessage({ type: 'setHtml', html: document.getText() });
    };

    const sub = vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() === document.uri.toString()) {
        pushHtml();
      }
    });
    webviewPanel.onDidDispose(() => sub.dispose());

    webviewPanel.webview.onDidReceiveMessage((msg) => {
      if (msg.type === 'ready') pushHtml();
    });
  }

  private getHtml(webview: vscode.Webview, nonce: string): string {
    const csp = buildBaseCsp(webview, nonce);
    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DocView HTML Preview</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; height: 100%; overflow: hidden;
      background: #18181b; color: #e4e4e7;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
    }
    .app { display: flex; flex-direction: column; height: 100vh; }
    .bar {
      display: flex; align-items: center; gap: 8px; padding: 8px 12px;
      background: #252526; border-bottom: 1px solid #3c3c3c;
    }
    .bar button {
      background: #333338; color: #e4e4e7; border: 1px solid #48484f;
      border-radius: 5px; padding: 4px 10px; cursor: pointer;
    }
    .bar button.active { background: #2563eb; border-color: #60a5fa; color: #fff; }
    .stage {
      flex: 1; overflow: auto; display: flex; justify-content: center;
      padding: 16px; background: #141417;
    }
    iframe {
      width: 100%; height: 100%; border: 1px solid #3c3c3c;
      background: #fff; border-radius: 6px; transition: width 0.2s ease;
    }
  </style>
</head>
<body>
  <div class="app">
    <div class="bar">
      <strong>HTML Multi-Viewport</strong>
      <button class="vp active" data-w="100%">Desktop (100%)</button>
      <button class="vp" data-w="768px">Tablet (768px)</button>
      <button class="vp" data-w="390px">Mobile (390px)</button>
    </div>
    <div class="stage">
      <iframe id="frame" sandbox="allow-scripts"></iframe>
    </div>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const frame = document.getElementById('frame');

    document.querySelectorAll('.vp').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.vp').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        frame.style.width = btn.dataset.w;
      };
    });

    window.addEventListener('message', (ev) => {
      if (ev.data.type === 'setHtml') {
        frame.srcdoc = ev.data.html;
      }
    });

    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
  }
}
