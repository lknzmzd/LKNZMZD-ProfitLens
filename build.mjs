import fs from 'node:fs'
import { build } from 'esbuild'
import * as L from 'lucide'
import sharp from 'sharp'
import { guides } from './guides.mjs'
import { translate } from './model.mjs'
const origin = (process.env.SITE_ORIGIN || 'https://profitlens.lknzmzd.com').replace(/\/$/, '')
if (!/^https:\/\/[a-z\d][a-z\d.-]*[a-z\d]$/i.test(origin))
  throw Error('Use an HTTPS origin without a path.')
const dist = 'dist'
fs.rmSync(dist, { recursive: true, force: true })
const write = (name, body) => {
  const path = dist + '/' + name
  fs.mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true })
  fs.writeFileSync(path, body)
}
for (const asset of ['logo.svg', 'catalog.webp', 'products.csv', 'sales.csv'])
  write(asset, fs.readFileSync(asset))
write(
  'font.woff2',
  fs.readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
)
write(
  'licenses.txt',
  ['@fontsource-variable/inter/LICENSE', 'lucide/LICENSE', 'preact/LICENSE', 'papaparse/LICENSE']
    .map((p) => p + '\n' + fs.readFileSync('node_modules/' + p, 'utf8'))
    .join('\n\n'),
)
await build({
  entryPoints: ['app.jsx', 'style.css'],
  bundle: true,
  external: ['/font.woff2', '/catalog.webp'],
  splitting: true,
  jsx: 'automatic',
  jsxImportSource: 'preact',
  minify: true,
  format: 'esm',
  target: ['es2022'],
  outdir: dist,
  legalComments: 'eof',
})
const icons =
  'LayoutDashboard Calculator Columns2 ShoppingCart Plus Store Settings CircleHelp Globe Database CalendarDays ChevronDown ChevronLeft ChevronRight HardDrive Download Upload Check X Package Search TrendingUp Percent ArrowDownRight ArrowUpRight Info ArrowUpDown ArrowUp ArrowDown Ellipsis Trash2 Pencil FileSpreadsheet Printer ReceiptText Wallet Bookmark ChartNoAxesCombined BriefcaseBusiness RotateCcw'.split(
    ' ',
  )
const sprite =
  '<svg aria-hidden="true" width="0" height="0" class="sprite" xmlns="http://www.w3.org/2000/svg">' +
  icons
    .map(
      (n) =>
        '<symbol id="i-' +
        n +
        '" viewBox="0 0 24 24">' +
        L[n][2]
          .map(
            ([tag, props]) =>
              '<' +
              tag +
              ' ' +
              Object.entries(props)
                .map(([k, v]) => k + '="' + v + '"')
                .join(' ') +
              '/>',
          )
          .join('') +
        '</symbol>',
    )
    .join('') +
  '</svg>'
const cover = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="DejaVu Sans,sans-serif"><rect width="1200" height="630" fill="#ecf8f2"/><text x="78" y="146" font-size="31" font-weight="bold" fill="#087e59">LKNZMZD</text><text x="72" y="297" font-size="91" font-weight="bold" fill="#14223e">ProfitLens</text><text x="76" y="393" fill="#455675" font-size="39">Track product profits.</text><text x="76" y="456" fill="#455675" font-size="39">Compare selling prices.</text><rect x="685" y="115" width="450" height="385" rx="28" fill="#fff"/><path d="M732 415H1082M732 340H1082M732 265H1082M732 190H1082" stroke="#ecf0f3" stroke-width="4"/><g stroke-linecap="round" fill="none" stroke-width="12"><path d="M732 350C780 340 805 228 858 285S973 216 992 244 1054 174 1082 170" stroke="#07966c"/><path d="M732 410Q782 385 815 393T919 354 1010 351 1082 302" stroke="#7958ed"/></g></svg>`,
)
await sharp(cover).png({ palette: true }).toFile('dist/social.png')
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
const url = (lang, id) => (lang === 'de' ? '/de/' : '/') + (id ? id + '/' : '')
const urls = []
for (const lang of ['en', 'de']) {
  const t = (s) => translate(s, lang),
    home = url(lang, ''),
    alt = lang === 'de' ? 'en' : 'de'
  for (const [id, title, desc, h1, p1, h2, p2, cta] of guides) {
    const path = url(lang, id),
      canonical = origin + path,
      name = t(title) + ' | LKNZMZD ProfitLens'
    const content = `<article class="guide"><div class="guideTop"><a class="brand" href="${home}"><img width="35" height="35" src="/logo.svg" alt="">ProfitLens</a><a href="${url(alt, id)}" lang="${alt}">${lang === 'de' ? 'English' : 'Deutsch'}</a></div>
 <div class="guideBox"><h1>${t(title)}</h1><p>${t(desc)}</p><a class="btn primary" href="${home}#${cta}">${t(cta === 'calculator' ? 'Open calculator|Rechner öffnen' : cta === 'compare' ? 'Compare scenarios|Szenarien vergleichen' : 'Open ProfitLens|ProfitLens öffnen')}</a>
 <h2>${t(h1)}</h2><p>${t(p1)}</p><h2>${t(h2)}</h2><p>${t(p2)}</p>
 <h2>${t('More from ProfitLens|Weitere Funktionen')}</h2><div class="links">${guides
   .filter((g) => g[0] !== id)
   .map((g) => '<a href="' + url(lang, g[0]) + '">' + t(g[1]) + '</a>')
   .join(
     '',
   )}</div></div><footer>LKNZMZD · ProfitLens 1.0 · <a href="/licenses.txt">${t('Licenses|Lizenzen')}</a></footer></article>`
    const json = {
      '@context': 'https://schema.org',
      '@type': id ? 'WebPage' : 'WebApplication',
      name: id ? t(title) : 'ProfitLens',
      url: canonical,
      description: t(desc),
      inLanguage: lang,
      publisher: { '@type': 'Organization', name: 'LKNZMZD' },
      ...(!id
        ? {
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Any',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
          }
        : {}),
    }
    const meta = ['en', 'de', 'x-default']
      .map((l) => '<link rel="alternate" hreflang="' + l + '" href="' + origin + url(l, id) + '">')
      .join('')
    const body = id
      ? content
      : sprite +
        '<div id="root"></div><details class="guideLink"><summary>' +
        t('ProfitLens guides and calculators|ProfitLens-Ratgeber und Funktionen') +
        '</summary>' +
        content +
        '</details><noscript>' +
        t('Enable JavaScript to use ProfitLens.|Aktiviere JavaScript zur Nutzung von ProfitLens.') +
        '</noscript>'
    const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(name)}</title><meta name="description" content="${escape(t(desc))}"><link rel="canonical" href="${canonical}">${meta}<link rel="preload" href="/font.woff2" as="font" type="font/woff2" crossorigin><link rel="icon" href="/logo.svg"><link rel="stylesheet" href="/style.css"><meta name="theme-color" content="#087e59"><meta property="og:url" content="${canonical}"><meta property="og:site_name" content="ProfitLens"><meta property="og:title" content="${escape(name)}"><meta property="og:type" content="website"><meta property="og:description" content="${escape(t(desc))}"><meta property="og:image" content="${origin}/social.png"><meta name="twitter:card" content="summary_large_image"><script type="application/ld+json">${JSON.stringify(json)}</script>${id ? '' : '<script type="module" src="/app.js"></script>'}</head><body>${body}</body></html>`
    write(path.slice(1) + 'index.html', html)
    urls.push(canonical)
  }
}
write(
  '404.html',
  '<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found | ProfitLens</title><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"><main class="blank"><h1>Page not found</h1><a class="btn primary" href="/">Open ProfitLens</a></main></html>',
)
write(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => '<url><loc>' + u + '</loc></url>').join('\n') +
    '\n</urlset>',
)
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n')
write(
  '_headers',
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; base-uri 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; form-action 'none'
/font.woff2
  Cache-Control: public, max-age=604800
/catalog.webp
  Cache-Control: public, max-age=604800
`,
)
console.log('Built', urls.length, 'localized pages for', origin)
