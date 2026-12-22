import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  optimizeDeps: {
    include: ['exceljs'],
  },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          exceljs: ['exceljs'],
          recharts: ['recharts'],
          vendor: ['react', 'react-dom', 'lucide-react'],
        },
      },
    },
  },
});
