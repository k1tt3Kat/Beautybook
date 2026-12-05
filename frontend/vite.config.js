import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Запросы к /api идут на локальный бэкенд
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
