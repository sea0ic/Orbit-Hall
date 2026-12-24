import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// GitHub Pages serves the repo at /Orbit-Hall/, so production builds use that base path.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/Orbit-Hall/' : '/',
}))
