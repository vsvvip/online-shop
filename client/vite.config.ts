import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Frontend dev server proxies /api to the Express backend on :4000.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    // Bind on all interfaces (IPv4 + IPv6) so http://localhost and
    // http://127.0.0.1 both work — Windows browsers often prefer IPv4.
    host: true,
    proxy: {
      // Proxy to 127.0.0.1 (not "localhost") to avoid IPv6 resolution issues.
      '/api': 'http://127.0.0.1:4000',
      '/uploads': 'http://127.0.0.1:4000',
    },
  },
});
