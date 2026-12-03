import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served from https://thatsnowymusic.github.io/mymusicjourney/
// so every file path must start with /mymusicjourney/. If the repo is ever
// renamed, change this to match or the live site will show a blank page.
export default defineConfig({
  base: '/mymusicjourney/',
  plugins: [react()],
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'),
  },
})
