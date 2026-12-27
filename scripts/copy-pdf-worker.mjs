// Copies the PDF.js worker that matches the installed pdfjs-dist version into /public.
// The resume scanner loads it from /pdf.worker.min.mjs, so the worker never comes from a CDN.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(dirname(require.resolve('pdfjs-dist/package.json')), 'build', 'pdf.worker.min.mjs');
const target = join(root, 'public', 'pdf.worker.min.mjs');

if (!existsSync(source)) {
    console.error(`[pdf-worker] Worker not found at ${source}. Reinstall dependencies with npm install.`);
    process.exit(1);
}

mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log('[pdf-worker] Copied PDF.js worker to public/pdf.worker.min.mjs');
