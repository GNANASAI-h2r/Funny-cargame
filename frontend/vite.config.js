import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`         → normal build in dist/
// `npm run build:single`  → ONE self-contained HTML file in dist-single/ (images embedded)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    chunkSizeWarningLimit: 2000,
    copyPublicDir: mode !== 'single',
  },
  server: { host: true },
}));
