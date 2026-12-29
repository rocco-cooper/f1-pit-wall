import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/f1-pit-wall/',
  plugins: [react(), tailwindcss()],
})
