import { defineConfig } from 'vite';
// base './' so the build works from any static sub-path (GitHub Pages, Cloudflare Pages, Itch.io).
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });
