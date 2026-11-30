// Builds a single self-contained index.html (JS + CSS inlined) that works when
// double-clicked from disk (file://), with no server, Node or internet needed.
import { build } from 'vite';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = resolve('dist-offline');
rmSync(out, { recursive: true, force: true });
await build({ logLevel: 'warn', build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 2000 } });

let html = readFileSync(join(out, 'index.html'), 'utf8');
const read = (p) => readFileSync(join(out, p.replace(/^\.?\//, '')), 'utf8');

html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => `<style>${read(href)}</style>`);
html = html.replace(/<script[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) => {
  const js = read(src).replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
if (/src="\.?\/?assets\//.test(html) || /href="\.?\/?assets\//.test(html)) throw new Error('Unresolved asset reference left in index.html');

writeFileSync(join(out, 'index.html'), html);
rmSync(join(out, 'assets'), { recursive: true, force: true });
console.log('Offline build ready:', join(out, 'index.html'), (html.length / 1024).toFixed(0) + ' kB');
