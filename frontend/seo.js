import { brand } from './src/brand.js'

const escapeXml = (text) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export const PRIVATE_PATHS = ['/admin', '/calendar', '/join/', '/n/']

export function seoPlugin(rawSiteUrl) {
  const base = (rawSiteUrl ?? '').trim().replace(/\/+$/, '')
  const absolute = (path) => (base ? `${base}${path}` : path)
  const title = `${brand.name} - ${brand.tagline}`.toLowerCase()

  const jsonLd = () =>
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: brand.name,
      description: brand.description,
      applicationCategory: 'ProductivityApplication',
      operatingSystem: 'Web',
      inLanguage: brand.language,
      ...(base ? { url: `${base}/`, image: absolute('/og-image.png') } : {}),
    }).replaceAll('<', '\\u003c')

  const headTags = () =>
    [
      `<meta name="description" content="${escapeXml(brand.description)}" />`,
      `<meta name="robots" content="index, follow, max-image-preview:large" />`,
      `<meta name="theme-color" content="${brand.themeColor}" />`,
      `<meta name="application-name" content="${escapeXml(brand.name)}" />`,
      `<meta name="apple-mobile-web-app-title" content="${escapeXml(brand.name)}" />`,
      `<meta name="mobile-web-app-capable" content="yes" />`,
      base && `<link rel="canonical" href="${base}/" />`,
      `<link rel="manifest" href="/manifest.webmanifest" />`,
      `<link rel="apple-touch-icon" href="/apple-touch-icon.png" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${escapeXml(brand.name)}" />`,
      `<meta property="og:locale" content="${brand.locale}" />`,
      `<meta property="og:title" content="${escapeXml(title)}" />`,
      `<meta property="og:description" content="${escapeXml(brand.description)}" />`,
      base && `<meta property="og:url" content="${base}/" />`,
      base && `<meta property="og:image" content="${absolute('/og-image.png')}" />`,
      base && `<meta property="og:image:width" content="1200" />`,
      base && `<meta property="og:image:height" content="630" />`,
      base && `<meta property="og:image:alt" content="${escapeXml(brand.name)}" />`,
      `<meta name="twitter:card" content="${base ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${escapeXml(title)}" />`,
      `<meta name="twitter:description" content="${escapeXml(brand.description)}" />`,
      base && `<meta name="twitter:image" content="${absolute('/og-image.png')}" />`,
      `<script type="application/ld+json">${jsonLd()}</script>`,
    ]
      .filter(Boolean)
      .map((tag) => `    ${tag}`)
      .join('\n')

  const robots = () =>
    [
      'User-agent: *',
      'Allow: /',
      ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
      ...(base ? ['', `Sitemap: ${base}/sitemap.xml`] : []),
      '',
    ].join('\n')

  const sitemap = () =>
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url>',
      `    <loc>${base}/</loc>`,
      `    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>`,
      '    <changefreq>monthly</changefreq>',
      '    <priority>1.0</priority>',
      '  </url>',
      '</urlset>',
      '',
    ].join('\n')

  const manifest = () =>
    JSON.stringify(
      {
        name: brand.name,
        short_name: brand.name,
        description: brand.description,
        lang: brand.language,
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: brand.themeColor,
        categories: ['productivity', 'utilities'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      null,
      2,
    )

  return {
    name: 'seo',
    transformIndexHtml: (html) =>
      html
        .replaceAll('%APP_TITLE%', escapeXml(title))
        .replaceAll('%APP_DESCRIPTION%', escapeXml(brand.description))
        .replace('%SEO_TAGS%', headTags().trimStart()),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots() })
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() })
      if (base) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
    },
  }
}
