import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The frontend talks to the Cloudflare Worker under /api.
// In development, run `npm run dev:api` (wrangler, port 8787) next to `npm run dev`.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
})
