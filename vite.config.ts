import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// DD_API=https://dear-donor.netlify.app npm run dev  runs the front end locally
// against a deployed site's functions (used to record the demo video).
const api = process.env.DD_API
export default defineConfig({
  plugins: [react()],
  server: api ? { proxy: { '/api': { target: api, changeOrigin: true } } } : undefined,
})
