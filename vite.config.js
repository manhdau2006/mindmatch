import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
import { englishInterface } from './build/englishInterface.js';

export default defineConfig({
  plugins: [react({ babel: id => ({ plugins: id.includes('?english') ? [englishInterface] : [] }) })],
  server: {
    port: 3000,
    open: true,
  },
});
