import { marked } from 'marked';
import * as vscode from 'vscode';
import { buildBaseCsp, getNonce } from '../utils/webviewUtils';

export class MarkdownEditorProvider implements vscode.CustomTextEditorProvider {
  async resolveCustomTextEditor(
    document: vscode.TextDocument,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    const nonce = getNonce();
    webviewPanel.webview.html = this.getHtml(webviewPanel.webview, nonce);

    let suppressNextDocChange = false;

    const sendRendered = async () => {
      const text = document.getText();
      const rendered = await marked.parse(text, { gfm: true, breaks: true });
      webviewPanel.webview.postMessage({ type: 'update', text, rendered });
    };

    const sub = vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() === document.uri.toString()) {
        if (suppressNextDocChange) {
          suppressNextDocChange = false;
          return;
        }
        void sendRendered();
      }
    });
    webviewPanel.onDidDispose(() => sub.dispose());

    webviewPanel.webview.onDidReceiveMessage(async (msg) => {
      if (msg.type === 'ready') {
        await sendRendered();
      } else if (msg.type === 'edit' && typeof msg.text === 'string') {
        suppressNextDocChange = true;
        const edit = new vscode.WorkspaceEdit();
        const fullRange = new vscode.Range(0, 0, document.lineCount, 0);
        edit.replace(document.uri, fullRange, msg.text);
        await vscode.workspace.applyEdit(edit);
        const rendered = await marked.parse(msg.text, { gfm: true, breaks: true });
        webviewPanel.webview.postMessage({ type: 'renderedOnly', rendered });
      } else if (msg.type === 'save') {
        await document.save();
      }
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
  <title>DocView Markdown</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; height: 100%; overflow: hidden;
      background: #1e1e1e; color: #e4e4e7;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .app { display: flex; flex-direction: column; height: 100vh; }
    .bar {
      display: flex; align-items: center; gap: 8px; padding: 8px 12px;
      background: #252526; border-bottom: 1px solid #3c3c3c; font-size: 12px;
    }
    .bar button {
      background: #333338; color: #e4e4e7; border: 1px solid #48484f;
      border-radius: 5px; padding: 4px 10px; cursor: pointer;
    }
    .bar button.active { background: #2563eb; border-color: #60a5fa; color: #fff; }
    .panes { display: flex; flex: 1; min-height: 0; }
    textarea {
      flex: 1; border: none; outline: none; resize: none; padding: 18px;
      background: #18181b; color: #e4e4e7; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px; line-height: 1.6; border-right: 1px solid #3c3c3c;
    }
    .preview {
      flex: 1; overflow: auto; padding: 24px 36px; line-height: 1.65;
      background: #1e1e1e; color: #e4e4e7;
    }
    .preview pre { background: #141417; padding: 12px; border-radius: 6px; overflow: auto; }
    .preview code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; }
    .preview table { border-collapse: collapse; margin: 12px 0; }
    .preview th, .preview td { border: 1px solid #3f3f46; padding: 6px 10px; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="app">
    <div class="bar">
      <strong>Markdown Live</strong>
      <button id="modeSplit" class="active">Split</button>
      <button id="modePreview">Preview Only</button>
      <button id="modeSource">Source Only</button>
      <button id="saveBtn" style="margin-left:auto">Save</button>
    </div>
    <div class="panes">
      <textarea id="editor" spellcheck="false"></textarea>
      <div id="preview" class="preview"></div>
    </div>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const editor = document.getElementById('editor');
    const preview = document.getElementById('preview');
    let timer = null;

    editor.oninput = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        vscode.postMessage({ type: 'edit', text: editor.value });
      }, 120);
    };

    document.getElementById('saveBtn').onclick = () => vscode.postMessage({ type: 'save' });

    function setMode(mode) {
      document.querySelectorAll('.bar button').forEach((b) => b.classList.remove('active'));
      if (mode === 'split') {
        document.getElementById('modeSplit').classList.add('active');
        editor.classList.remove('hidden');
        preview.classList.remove('hidden');
      } else if (mode === 'preview') {
        document.getElementById('modePreview').classList.add('active');
        editor.classList.add('hidden');
        preview.classList.remove('hidden');
      } else {
        document.getElementById('modeSource').classList.add('active');
        editor.classList.remove('hidden');
        preview.classList.add('hidden');
      }
    }
    document.getElementById('modeSplit').onclick = () => setMode('split');
    document.getElementById('modePreview').onclick = () => setMode('preview');
    document.getElementById('modeSource').onclick = () => setMode('source');

    window.addEventListener('message', (ev) => {
      const msg = ev.data;
      if (msg.type === 'update') {
        if (editor.value !== msg.text) editor.value = msg.text;
        preview.innerHTML = msg.rendered;
      } else if (msg.type === 'renderedOnly') {
        preview.innerHTML = msg.rendered;
      }
    });

    vscode.postMessage({ type: 'ready' });
  </script>
</body>
</html>`;
  }
}
