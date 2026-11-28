import * as crypto from 'crypto';
import * as vscode from 'vscode';

export function getNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildBaseCsp(webview: vscode.Webview, nonce: string, allowInlineStyle = true): string {
  const styleSrc = allowInlineStyle ? `'unsafe-inline' ${webview.cspSource}` : `'nonce-${nonce}' ${webview.cspSource}`;
  return [
    `default-src 'none'`,
    `img-src ${webview.cspSource} data: blob:`,
    `font-src ${webview.cspSource} data:`,
    `style-src ${styleSrc}`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`,
    `worker-src ${webview.cspSource} blob:`,
    `frame-src data: blob:`
  ].join('; ');
}
