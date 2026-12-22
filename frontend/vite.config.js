import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  server: {
    // The browser only talks to Vite, so the API needs no CORS setup.
    proxy: {
      '/telemetry': process.env.API_URL || 'http://127.0.0.1:8000',
    },
  },
})
