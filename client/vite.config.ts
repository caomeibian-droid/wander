import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', ['VITE_API_URL', 'RAILWAY_ENVIRONMENT_ID'])
  if (command === 'build' && env.RAILWAY_ENVIRONMENT_ID) {
    const apiUrl = env.VITE_API_URL?.trim()
    if (!apiUrl || !/^https:\/\/[^/?#]+\/api\/?$/.test(apiUrl)) {
      throw new Error('Set VITE_API_URL to the HTTPS Backend origin followed by /api before deploying.')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy: { '/api': 'http://127.0.0.1:18080' } },
  }
})
