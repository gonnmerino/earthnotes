import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { brand } from './src/brand.js'
import { seoPlugin } from './seo.js'

const escapeXml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

const faviconSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#1C1C1B"/><text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="Manrope, system-ui, 'Segoe UI', Arial, sans-serif" font-size="40" font-weight="800" fill="#FFFFFF">${escapeXml(brand.mark)}</text></svg>`

function brandPlugin() {
  return {
    name: 'brand',
    transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', escapeXml(brand.name)),
    configureServer(server) {
      server.middlewares.use('/favicon.svg', (req, res) => {
        res.setHeader('Content-Type', 'image/svg+xml')
        res.end(faviconSvg())
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'favicon.svg', source: faviconSvg() })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  return {
    plugins: [react(), tailwindcss(), brandPlugin(), seoPlugin(env.VITE_SITE_URL)],
  }
})
