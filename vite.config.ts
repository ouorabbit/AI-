import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import { rankingsApi } from './server/feed.ts'

function addApi(server: ViteDevServer | PreviewServer) {
  server.middlewares.use('/api/rankings', rankingsApi)
}
export default defineConfig({
  base: './',
  plugins: [react(), { name: 'livebench', configureServer: addApi, configurePreviewServer: addApi }],
  server: { port: 3000 },
})
