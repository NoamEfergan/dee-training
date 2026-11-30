import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
const root = new URL('../dist/', import.meta.url).pathname
const walk = (dir) => readdirSync(dir).flatMap(name => { const p = join(dir, name); return statSync(p).isDirectory() ? walk(p) : [p] })
const pages = walk(root).filter(p => p.endsWith('.html'))
const play = 'https://play.google.com/store/apps/details?id=dev.nowham.dee'
for (const path of pages) {
  const html = readFileSync(path, 'utf8')
  for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (!raw.startsWith('/') || raw.startsWith('//')) continue
    const url = new URL(raw.replaceAll('&amp;', '&'), 'https://dee.training')
    const target = join(root, decodeURIComponent(url.pathname))
    assert(existsSync(target), `${path}: missing ${raw}`)
    if (url.hash && url.pathname.endsWith('/')) {
      const dest = readFileSync(join(target, 'index.html'), 'utf8')
      assert(dest.includes(`id="${url.hash.slice(1)}"`), `${path}: missing anchor ${raw}`)
    }
  }
}
for (const locale of ['', 'es', 'fr', 'de', 'nl', 'pt-br', 'he']) {
  const html = readFileSync(join(root, locale, 'index.html'), 'utf8')
  const slug = locale || 'en'
  const token = slug.replaceAll('-', '_')
  const tagged = (base, pattern) => [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href.replaceAll('&amp;', '&')).filter(href => href.startsWith(base) && pattern.test(href))
  assert.equal(tagged('https://play.google.com/store/apps/details?id=dev.nowham.dee', new RegExp(`referrer=utm_source%3Ddee_training%26utm_medium%3Dorganic_web%26utm_campaign%3Dhome_${token}$`)).length, 2, `${locale}: home Play links`)
  assert.equal(tagged('https://apps.apple.com/app/id6788483296', new RegExp(`^[^?]+\\?pt=125910193&ct=site_home_${token}$`)).length, 2, `${locale}: home App Store links`)
  assert.equal(tagged('https://play.google.com/store/apps/details?id=dev.nowham.dee', /utm_campaign%3Dheader$/).length, 1, `${locale}: header Play link`)
  assert.equal(tagged('https://apps.apple.com/app/id6788483296', /ct=site_header$/).length, 1, `${locale}: header App Store link`)
  assert(html.includes('<meta name="apple-itunes-app" content="app-id=6788483296"'), `${locale}: missing smart app banner`)
  const hrefs = {en: '', es: 'es/', fr: 'fr/', de: 'de/', nl: 'nl/', 'pt-BR': 'pt-br/', 'he-IL': 'he/'}
  for (const lang of ['en', 'es-ES', 'fr-FR', 'de-DE', 'nl-NL', 'pt-BR', 'he-IL', 'x-default']) {
    const path = lang === 'en' || lang === 'x-default' ? '' : hrefs[lang.replace(/^(es|fr|de|nl)-.*/, '$1')] ?? hrefs[lang]
    assert(html.includes(`hreflang="${lang}" href="https://dee.training/${path}"`), `${locale}: missing absolute hreflang ${lang}`)
  }
  for (const key of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
    assert(new RegExp(key + ' content="[^"]*Android').test(html), `${locale}: ${key} missing Android`)
  }
  const schemas = [...html.matchAll(/type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json))
  const schema = schemas.find(item => item['@type'] === 'MobileApplication')
  assert(schema.operatingSystem.includes('Android'))
  assert(schema.installUrl.includes(play))
  assert(schema.availableLanguage.includes('ja') && schema.availableLanguage.includes('th'))
  assert.equal(schema.offers.price, '0')
  assert(!JSON.stringify(schemas).includes('aggregateRating'))
  assert(schemas.some(item => item['@type'] === 'Organization') && schemas.some(item => item['@type'] === 'WebSite'))
}
console.log(`Passed: ${pages.length} pages, internal links and anchors, 7 locales, both stores and metadata.`)
