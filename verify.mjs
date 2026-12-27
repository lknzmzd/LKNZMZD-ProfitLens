import assert from 'node:assert/strict'
import { readFileSync, statSync, existsSync } from 'node:fs'
import { guides } from './guides.mjs'
const origin = (process.env.SITE_ORIGIN || 'https://profitlens.lknzmzd.com').replace(/\/$/, '')
const read = (file) => readFileSync('dist/' + file, 'utf8')
const path = (lang, id) => (lang === 'de' ? '/de/' : '/') + (id ? id + '/' : '')
const titles = new Set(),
  descriptions = new Set(),
  pages = new Set()
function unique(set, value, where) {
  assert(value?.trim() && !set.has(value), 'Missing or duplicate value on ' + where)
  set.add(value)
}
for (const [id] of guides)
  for (const lang of ['en', 'de']) {
    const page = path(lang, id),
      url = origin + page
    const html = read(page.slice(1) + 'index.html')
    unique(pages, url, page)
    unique(titles, html.match(/<title>(.+?)<\/title>/)?.[1], page)
    unique(descriptions, html.match(/<meta name="description" content="([^"]+)"/)?.[1], page)
    for (const marker of [
      '<html lang="' + lang + '">',
      '<h1>',
      'rel="canonical" href="' + url + '"',
      'property="og:url" content="' + url + '"',
      'property="og:image" content="' + origin + '/social.png"',
    ])
      assert(html.includes(marker), page + ' lacks ' + marker)
    for (const l of ['en', 'de', 'x-default'])
      assert(
        html.includes('hreflang="' + l + '" href="' + origin + path(l, id) + '"'),
        page + ' lacks ' + l,
      )
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
    assert.equal(data.url, url)
    assert.equal(data.inLanguage, lang)
    assert.equal(data['@type'], id ? 'WebPage' : 'WebApplication')
    for (const [, value] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
      const file = value.split('#')[0]
      assert(
        existsSync('dist' + file + (file.endsWith('/') ? 'index.html' : '')),
        page + ' links to missing ' + value,
      )
    }
    if (!id) assert(html.includes('src="/app.js"'))
  }
assert.equal(pages.size, 18)
const urls = Array.from(read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1])
assert.equal(urls.length, pages.size)
assert.deepEqual(new Set(urls), pages)
assert(read('robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'))
assert(read('404.html').includes('noindex'))
assert(read('_headers').includes('Content-Security-Policy'))
assert(!existsSync('dist/review.html'))
for (const file of [
  'app.js',
  'style.css',
  'social.png',
  'catalog.webp',
  'logo.svg',
  'licenses.txt',
  'font.woff2',
  'sales.csv',
  'products.csv',
])
  assert(statSync('dist/' + file).size > 0)
console.log(
  'Verified',
  pages.size,
  'localized pages, links, metadata, structured data, sitemap and required assets.',
)
