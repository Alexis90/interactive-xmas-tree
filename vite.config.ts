import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'InteractiveChristmasTree',
      fileName: 'interactive-christmas-tree',
      formats: ['es', 'umd'],
    },
    rollupOptions: {
      external: ['three'],
      output: {
        globals: { three: 'THREE' },
      },
    },
    sourcemap: true,
  },
  assetsInclude: ['**/*.glsl'],
});
