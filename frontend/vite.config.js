import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const API_URL = process.env.API_URL || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'happy-dom',
    // A zone that is not UTC, so a time wrongly read as local shows up even
    // on a machine (or CI) set to UTC.
    env: { TZ: 'America/New_York' },
    unstubGlobals: true,
  },
  server: {
    // The browser only talks to Vite, so the API needs no CORS setup.
    proxy: {
      '/telemetry': API_URL,
      '/satellites': API_URL,
    },
  },
})
