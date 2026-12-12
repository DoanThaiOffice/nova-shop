import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' giúp web chạy được ở mọi đường dẫn GitHub Pages (https://ten.github.io/ten-repo/)
export default defineConfig({
  plugins: [react()],
  base: './',
})
