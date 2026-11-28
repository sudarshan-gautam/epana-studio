import * as esbuild from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';

const isWatch = process.argv.includes('--watch');

function copyVendorAssets() {
  const vendorDir = path.resolve('media/vendor');
  fs.mkdirSync(vendorDir, { recursive: true });

  const pdfjsBuild = path.resolve('node_modules/pdfjs-dist/build');
  const pdfMjs = path.join(pdfjsBuild, 'pdf.min.mjs');
  const workerMjs = path.join(pdfjsBuild, 'pdf.worker.min.mjs');
  if (fs.existsSync(pdfMjs)) {
    fs.copyFileSync(pdfMjs, path.join(vendorDir, 'pdf.min.mjs'));
  }
  if (fs.existsSync(workerMjs)) {
    fs.copyFileSync(workerMjs, path.join(vendorDir, 'pdf.worker.min.mjs'));
  }

  const pdfLibMin = path.resolve('node_modules/pdf-lib/dist/pdf-lib.min.js');
  if (fs.existsSync(pdfLibMin)) {
    fs.copyFileSync(pdfLibMin, path.join(vendorDir, 'pdf-lib.min.js'));
  }
}

copyVendorAssets();

const ctx = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  bundle: true,
  outfile: 'dist/extension.js',
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  target: 'node18',
  sourcemap: true,
  minify: !isWatch
});

if (isWatch) {
  await ctx.watch();
  console.log('Watching...');
} else {
  await ctx.rebuild();
  await ctx.dispose();
  console.log('Build complete.');
}
