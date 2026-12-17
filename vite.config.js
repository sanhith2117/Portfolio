import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'esnext',
    rollupOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'three-vendor',
              test: /node_modules[\\/](three|@react-three)/,
            },
            {
              name: 'gsap-vendor',
              test: /node_modules[\\/]gsap/,
            },
          ],
        },
      },
    },
  },
});
