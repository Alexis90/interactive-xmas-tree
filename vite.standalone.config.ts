import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Single-file ES module with three.js bundled in, for pages without a bundler:
//   <script type="module" src=".../interactive-christmas-tree.standalone.js"></script>
export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: () => 'interactive-christmas-tree.standalone.js',
    },
    rollupOptions: {
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
  },
  assetsInclude: ['**/*.glsl'],
});
