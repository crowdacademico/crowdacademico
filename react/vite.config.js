import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Tailwind pelo plugin oficial, não pelo <script> CDN: o CSS é gerado no build e o bundle fica autossuficiente
  // (funciona sem rede).
  plugins: [react(), tailwindcss()],
})
