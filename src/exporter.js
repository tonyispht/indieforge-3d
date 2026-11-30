// .GLB export: only the asset group (never lights, grid, wireframe or the humanoid reference).
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import JSZip from 'jszip';

export async function exportGLB(group) {
  const exporter = new GLTFExporter();
  const buf = await exporter.parseAsync(group, { binary: true, onlyVisible: false, includeCustomExtensions: false });
  if (!(buf instanceof ArrayBuffer)) throw new Error('GLB export failed: expected binary output');
  const head = new DataView(buf);
  if (head.getUint32(0, true) !== 0x46546c67 || head.getUint32(4, true) !== 2 || head.getUint32(8, true) !== buf.byteLength) {
    throw new Error('GLB export produced an invalid header');
  }
  return buf;
}

export function downloadBlob(data, filename, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function zipFiles(files) {
  const zip = new JSZip();
  for (const { name, data } of files) zip.file(name, data);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'asset';
