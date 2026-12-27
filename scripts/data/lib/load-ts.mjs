// Loads a TypeScript module from src/ for the build scripts without adding a runtime dependency.
// The module must not import anything that needs bundling (keep such files import-free).
import ts from 'typescript';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '../../..');
const cacheDir = path.join(ROOT, 'scripts/data/.cache/ts');

export async function importTs(relativePath) {
    const absolute = path.resolve(ROOT, relativePath);
    const source = readFileSync(absolute, 'utf8');
    const { outputText, diagnostics } = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
        reportDiagnostics: true,
        fileName: absolute,
    });
    const errors = (diagnostics ?? []).filter((d) => d.category === ts.DiagnosticCategory.Error);
    if (errors.length) {
        throw new Error(`Could not transpile ${relativePath}: ${errors.map((e) => ts.flattenDiagnosticMessageText(e.messageText, '\n')).join('; ')}`);
    }
    mkdirSync(cacheDir, { recursive: true });
    const out = path.join(cacheDir, path.basename(relativePath).replace(/\.ts$/, '.mjs'));
    writeFileSync(out, outputText);
    return import(pathToFileURL(out).href);
}
