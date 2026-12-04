import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// în dezvoltare, /api merge la serverul local din Server/ (port 3001)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
