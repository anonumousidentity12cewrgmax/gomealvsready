import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const envAll = loadEnv(mode, process.cwd(), '')
  for (const [key, value] of Object.entries(envAll)) {
    if (process.env[key] === undefined) process.env[key] = value
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const plugins: any[] = [react(), tailwindcss()]
  try {
    // @ts-ignore optional arena plugin
    const m = await import('./.vite-source-tags.js')
    plugins.push(m.sourceTags())
  } catch {
    /* optional */
  }

  const processEnvDefines: Record<string, string> = {}
  for (const [key, value] of Object.entries(envAll)) {
    if (key.startsWith('VITE_') || key.startsWith('NEXT_PUBLIC_')) {
      processEnvDefines[`process.env.${key}`] = JSON.stringify(value)
    }
  }

  return {
    plugins,
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
    appType: 'spa' as const,
    server: {
      port: 5173,
      strictPort: false,
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
      },
    },
    preview: {
      port: 4173,
      proxy: {
        '/api': {
          target: 'http://localhost:3001',
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
