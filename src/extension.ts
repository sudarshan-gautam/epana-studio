import * as path from 'path';
import * as vscode from 'vscode';
import { PdfEditorProvider } from './editors/pdfEditor';
import { DocxEditorProvider } from './editors/docxEditor';
import { XlsxEditorProvider } from './editors/xlsxEditor';
import { MarkdownEditorProvider } from './editors/markdownEditor';
import { HtmlPreviewProvider } from './editors/htmlEditor';

const EXT_TO_VIEWTYPE: Record<string, string> = {
  '.pdf': 'docview.pdfEditor',
  '.docx': 'docview.docxEditor',
  '.xlsx': 'docview.xlsxEditor',
  '.xls': 'docview.xlsxEditor',
  '.csv': 'docview.xlsxEditor',
  '.md': 'docview.markdownEditor',
  '.html': 'docview.htmlPreview',
  '.htm': 'docview.htmlPreview'
};

export function activate(context: vscode.ExtensionContext): void {
  const webviewOptions = {
    webviewOptions: { retainContextWhenHidden: true },
    supportsMultipleEditorsPerDocument: false
  };

  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider('docview.pdfEditor', new PdfEditorProvider(context), webviewOptions),
    vscode.window.registerCustomEditorProvider('docview.docxEditor', new DocxEditorProvider(), webviewOptions),
    vscode.window.registerCustomEditorProvider('docview.xlsxEditor', new XlsxEditorProvider(), webviewOptions),
    vscode.window.registerCustomEditorProvider('docview.markdownEditor', new MarkdownEditorProvider(), {
      webviewOptions: { retainContextWhenHidden: true }
    }),
    vscode.window.registerCustomEditorProvider('docview.htmlPreview', new HtmlPreviewProvider(), webviewOptions)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('docview.openWithDocView', async (resource?: vscode.Uri) => {
      const targetUri = resource ?? vscode.window.activeTextEditor?.document.uri;
      if (!targetUri) {
        vscode.window.showInformationMessage('Open a supported file (PDF, DOCX, XLSX, CSV, MD, HTML) first.');
        return;
      }
      const ext = path.extname(targetUri.fsPath).toLowerCase();
      const viewType = EXT_TO_VIEWTYPE[ext];
      if (!viewType) {
        vscode.window.showWarningMessage(`DocView Suite does not support "${ext}" files.`);
        return;
      }
      await vscode.commands.executeCommand('vscode.openWith', targetUri, viewType);
    })
  );
}

export function deactivate(): void {}
