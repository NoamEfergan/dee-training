import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = new URL('../dist/', import.meta.url).pathname
const readPage = path => readFileSync(join(dist, path, 'index.html'), 'utf8')

function storeLink(html, label) {
  const match = html.match(new RegExp(`href="([^"]+)" aria-label="Get Dee on ${label}"`))
  assert(match, `Missing ${label} store link`)
  return new URL(match[1].replaceAll('&amp;', '&'))
}

function checkStoreLinks(path, attribution) {
  const html = readPage(path)
  const apple = storeLink(html, 'the App Store')
  const play = storeLink(html, 'Google Play')

  assert.equal(apple.hostname, 'apps.apple.com')
  assert.equal(apple.pathname, '/app/id6788483296')
  assert.equal(apple.searchParams.get('pt'), '125910193')
  assert.equal(apple.searchParams.get('ct'), attribution.token)
  if (!attribution.plain) assert.equal(apple.searchParams.get('ppid'), 'a8cbf41a-f2c2-4620-9142-4be86d24d96b')

  assert.equal(play.hostname, 'play.google.com')
  assert.equal(play.pathname, '/store/apps/details')
  assert.equal(play.searchParams.get('id'), 'dev.nowham.dee')
  assert.match(play.search, /referrer=utm_source%3D[^&]+%26utm_medium%3D[^&]+%26utm_campaign%3D/)
  const referrer = new URLSearchParams(play.searchParams.get('referrer'))
  assert.equal(referrer.get('utm_source'), attribution.source)
  assert.equal(referrer.get('utm_medium'), attribution.medium)
  assert.equal(referrer.get('utm_campaign'), attribution.campaign)
}

for (const token of ['meta_guess', 'meta_between', 'meta_heard', 'meta_audio_round_v1']) {
  checkStoreLinks(`get/${token}`, {token, source: 'meta', medium: 'paid_social', campaign: token})
}

checkStoreLinks('get/nikita', {token: 'creator_nikita', source: 'instagram', medium: 'creator', campaign: 'creator_nikita'})
const creatorPage = readPage('get/nikita')
assert.match(creatorPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=NIKITA"/)
assert.match(creatorPage, /Valid until 3 May 2027\./)
assert.match(creatorPage, /<meta name="robots" content="noindex/)

checkStoreLinks('get/liam', {token: 'creator_liam', source: 'instagram', medium: 'creator', campaign: 'creator_liam'})
const liamPage = readPage('get/liam')
assert.match(liamPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=LIAM"/)
assert.match(liamPage, /For Liam Nolan(&#39;|')s students/)
checkStoreLinks('get/tiernan', {token: 'creator_tiernan', source: 'instagram', medium: 'creator', campaign: 'creator_tiernan'})
const tiernanPage = readPage('get/tiernan')
assert.match(tiernanPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=TIERNAN"/)
assert.match(tiernanPage, /For @tiernan_kiatphontip(&#39;|')s followers/)
checkStoreLinks('get/sami', {token: 'creator_sami', source: 'instagram', medium: 'creator', campaign: 'creator_sami'})
const samiPage = readPage('get/sami')
assert.match(samiPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=SAMI"/)
assert.match(samiPage, /For @samihayes___(&#39;|')s followers/)
checkStoreLinks('get/aidan', {token: 'creator_aidan', source: 'instagram', medium: 'creator', campaign: 'creator_aidan'})
const aidanPage = readPage('get/aidan')
assert.match(aidanPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=AIDAN"/)
assert.match(aidanPage, /For @muaythaistoic(&#39;|')s followers/)
for (const [slug, code] of Object.entries({nikita: 'NIKITA', liam: 'LIAM', tiernan: 'TIERNAN', sami: 'SAMI', aidan: 'AIDAN'})) {
  const page = readPage(`get/${slug}`)
  assert.match(page, /tap <strong[^>]*>Got a creator code\?<\/strong>/, `${slug} shows the in-app steps`)
  assert.match(page, new RegExp(`Enter <strong[^>]*>${code}</strong>, then tap <strong[^>]*>Start free month</strong>`), `${slug} shows its code in the in-app steps`)
  assert.match(page, new RegExp(`<strong[^>]*>Redeem code</strong>, and enter <strong[^>]*>${code}</strong>\\. Google Play codes only work for people who have never subscribed\\.`), `${slug} keeps the Google Play fallback`)
  assert.match(page, /<html lang="en-GB"/)
}
assert.match(creatorPage, /For @nikita_parlevliet(&#39;|')s followers/)

// Brazilian Portuguese page, in-app Android route only (no Google Play promo code).
checkStoreLinks('get/neks', {token: 'creator_neks', source: 'instagram', medium: 'creator', campaign: 'creator_neks'})
const neksPage = readPage('get/neks')
assert.match(neksPage, /<html lang="pt-BR"/)
assert.match(neksPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=NEKS"/)
assert.match(neksPage, /Para quem segue @neks_muaythai/)
assert.match(neksPage, /toque em <strong[^>]*>Tem um código de criador\?<\/strong>/)
assert.match(neksPage, /Digite <strong[^>]*>NEKS<\/strong> e toque em <strong[^>]*>Começar mês grátis<\/strong>/)
assert.match(neksPage, /Válido até 3 de maio de 2027\./)
assert.doesNotMatch(neksPage, /Redeem code/, 'neks has no Google Play promo code')

// French page, in-app Android route only (no Google Play promo code).
checkStoreLinks('get/zoee', {token: 'creator_zoee', source: 'instagram', medium: 'creator', campaign: 'creator_zoee'})
const zoeePage = readPage('get/zoee')
assert.match(zoeePage, /<html lang="fr"/)
assert.match(zoeePage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=ZOEE"/)
assert.match(zoeePage, /Pour les abonnés de @zoeehablot/)
assert.match(zoeePage, /Votre premier mois offert/)
assert.match(zoeePage, /touchez <strong[^>]*>Vous avez un code créateur \?<\/strong>/)
assert.match(zoeePage, /Saisissez <strong[^>]*>ZOEE<\/strong>, puis touchez <strong[^>]*>Commencer le mois offert<\/strong>/)
assert.match(zoeePage, /Valable jusqu&#39;au 11 mai 2027\.|Valable jusqu'au 11 mai 2027\./)
assert.doesNotMatch(zoeePage, /Redeem code/, 'zoee has no Google Play promo code')

checkStoreLinks('get/gregg', {token: 'creator_gregg', source: 'instagram', medium: 'creator', campaign: 'creator_gregg'})
const greggPage = readPage('get/gregg')
assert.match(greggPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=GREGG"/)
assert.match(greggPage, /For @greggappletonmuaythai(&#39;|')s followers/)
assert.match(greggPage, /tap <strong[^>]*>Got a creator code\?<\/strong>/)
assert.match(greggPage, /Enter <strong[^>]*>GREGG<\/strong>, then tap <strong[^>]*>Start free month<\/strong>/)
checkStoreLinks('get/kevin', {token: 'creator_kevin', source: 'instagram', medium: 'creator', campaign: 'creator_kevin'})
const kevinPage = readPage('get/kevin')
assert.match(kevinPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=KEVIN"/)
assert.match(kevinPage, /For @dasoulassassin(&#39;|')s followers/)
assert.match(kevinPage, /tap <strong[^>]*>Got a creator code\?<\/strong>/)
assert.match(kevinPage, /Enter <strong[^>]*>KEVIN<\/strong>, then tap <strong[^>]*>Start free month<\/strong>/)
checkStoreLinks('get/alberto', {token: 'creator_alberto', source: 'instagram', medium: 'creator', campaign: 'creator_alberto'})
const albertoPage = readPage('get/alberto')
assert.match(albertoPage, /<html lang="es-ES"/)
assert.match(albertoPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=ALBERTO"/)
assert.match(albertoPage, /Para los seguidores de @alf_bert/)
assert.match(albertoPage, /Tu primer mes gratis/)
assert.match(albertoPage, /toca <strong[^>]*>¿Tienes un código de creador\?<\/strong>/)
assert.match(albertoPage, /Introduce <strong[^>]*>ALBERTO<\/strong> y toca <strong[^>]*>Empezar el mes gratis<\/strong>/)
assert.match(albertoPage, /Válido hasta el 27 de mayo de 2027\./)
assert.doesNotMatch(albertoPage, /Redeem code/, 'alberto has no Google Play promo code')
checkStoreLinks('get/josecarlos', {token: 'creator_josecarlos', source: 'instagram', medium: 'creator', campaign: 'creator_josecarlos'})
const josecarlosPage = readPage('get/josecarlos')
assert.match(josecarlosPage, /<html lang="es-ES"/)
assert.match(josecarlosPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=JOSECARLOS"/)
assert.match(josecarlosPage, /Para los seguidores de @jose_carlos_jaramillo/)
assert.match(josecarlosPage, /Introduce <strong[^>]*>JOSECARLOS<\/strong> y toca <strong[^>]*>Empezar el mes gratis<\/strong>/)
assert.match(josecarlosPage, /Válido hasta el 28 de mayo de 2027\./)
assert.doesNotMatch(josecarlosPage, /Redeem code/, 'josecarlos has no Google Play promo code')
checkStoreLinks('get/alex', {token: 'creator_alex', source: 'instagram', medium: 'creator', campaign: 'creator_alex'})
const alexPage = readPage('get/alex')
assert.match(alexPage, /<html lang="pt-BR"/)
assert.match(alexPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=ALEX"/)
assert.match(alexPage, /Para quem segue @alexsantosferreira_/)
assert.match(alexPage, /toque em <strong[^>]*>Tem um código de criador\?<\/strong>/)
assert.match(alexPage, /Digite <strong[^>]*>ALEX<\/strong> e toque em <strong[^>]*>Começar mês grátis<\/strong>/)
assert.match(alexPage, /Válido até 13 de junho de 2027\./)
assert.doesNotMatch(alexPage, /Redeem code/, 'alex has no Google Play promo code')
checkStoreLinks('get/julio', {token: 'creator_julio', source: 'instagram', medium: 'creator', campaign: 'creator_julio'})
const julioPage = readPage('get/julio')
assert.match(julioPage, /<html lang="pt-BR"/)
assert.match(julioPage, /href="https:\/\/apps\.apple\.com\/redeem\?ctx=offercodes&amp;id=6788483296&amp;code=JULIO"/)
assert.match(julioPage, /Para quem segue @geoide_01/)
assert.match(julioPage, /toque em <strong[^>]*>Tem um código de criador\?<\/strong>/)
assert.match(julioPage, /Digite <strong[^>]*>JULIO<\/strong> e toque em <strong[^>]*>Começar mês grátis<\/strong>/)
assert.match(julioPage, /Válido até 16 de junho de 2027\./)
assert.doesNotMatch(julioPage, /Redeem code/, 'julio has no Google Play promo code')
checkStoreLinks('get/franck', {token: 'creator_franck', source: 'instagram', medium: 'creator', campaign: 'creator_franck'})
const franckPage = readPage('get/franck')
assert.match(franckPage, /<html lang="fr"/)
assert.match(franckPage, /code=FRANCK"/)
assert.match(franckPage, /Pour les abonnés de @franckmaccabi/)
assert.match(franckPage, /Saisissez <strong[^>]*>FRANCK<\/strong>, puis touchez/)

checkStoreLinks('solo-muay-thai-workout', {
  token: 'site_solo_workout_20260924',
  source: 'dee_training',
  medium: 'organic_web',
  campaign: 'solo_muay_thai_workout',
})

const guide = readPage('solo-muay-thai-workout')
assert.match(guide, /<h1 id="guide-title">A 20-minute solo/)
assert.match(guide, /class="guide-text-link" href="#with-dee">Get Dee/)
assert.match(guide, /class="guide-hero__product"/)
assert.match(guide, /<link rel="canonical" href="https:\/\/dee\.training\/solo-muay-thai-workout\/"/)
assert.doesNotMatch(guide, /<meta name="robots" content="noindex/)
assert.match(readPage(''), /href="\/solo-muay-thai-workout\/"/)
assert.match(readFileSync(join(dist, 'sitemap-0.xml'), 'utf8'), /https:\/\/dee\.training\/solo-muay-thai-workout\//)

const timer = readPage('muay-thai-round-timer')
checkStoreLinks('muay-thai-round-timer', {token: 'site_round_timer', source: 'dee_training', medium: 'organic_web', campaign: 'round_timer', plain: true})
assert.match(timer, /<title>Muay Thai Round Timer: Free, Bell and Spoken Calls \| Dee<\/title>/)
assert.match(timer, /<link rel="canonical" href="https:\/\/dee\.training\/muay-thai-round-timer\/"/)
assert.match(timer, /<meta name="apple-itunes-app" content="app-id=6788483296"/)
assert.doesNotMatch(timer, /<meta name="robots" content="noindex/)
assert.equal((timer.match(/<h1\b/g) ?? []).length, 1)
assert(!timer.includes('\u2014'))
const timerSchemas = [...timer.matchAll(/type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json))
assert(timerSchemas.some(item => item['@type'] === 'WebApplication'))
const faqSchema = timerSchemas.find(item => item['@type'] === 'FAQPage')
for (const {name} of faqSchema.mainEntity) assert(timer.includes(`<summary>${name}</summary>`), `FAQ not visible: ${name}`)
assert.match(readPage(''), /href="\/muay-thai-round-timer\/"/)
assert.match(readPage('solo-muay-thai-workout'), /href="\/muay-thai-round-timer\/"/)
assert.match(readFileSync(join(dist, 'sitemap-0.xml'), 'utf8'), /https:\/\/dee\.training\/muay-thai-round-timer\//)
const homeTitle = readPage('')
assert.match(homeTitle, /<title>Muay Thai Workout App and Round Timer \| Dee<\/title>/)
assert.match(homeTitle, /<h1 id="hero-title">Muay Thai workouts, called out loud\.<\/h1>/)
assert.match(homeTitle, /<meta name="google-site-verification"|<meta name="apple-itunes-app" content="app-id=6788483296"/)
assert.match(readPage('try'), /<meta name="apple-itunes-app" content="app-id=6788483296, app-clip-bundle-id=dev\.nowham\.Dee\.Clip"/)
assert.equal((readPage('try').match(/name="apple-itunes-app"/g) ?? []).length, 1)
assert.doesNotMatch(readPage('get/nikita'), /apple-itunes-app/)

const coachLocales = [
  {slug: '', path: 'coaches', lang: 'en-GB', dir: 'ltr'},
  {slug: 'es', path: 'es/coaches', lang: 'es-ES', dir: 'ltr'},
  {slug: 'fr', path: 'fr/coaches', lang: 'fr-FR', dir: 'ltr'},
  {slug: 'de', path: 'de/coaches', lang: 'de-DE', dir: 'ltr'},
  {slug: 'nl', path: 'nl/coaches', lang: 'nl-NL', dir: 'ltr'},
  {slug: 'pt-br', path: 'pt-br/coaches', lang: 'pt-BR', dir: 'ltr'},
  {slug: 'he', path: 'he/coaches', lang: 'he-IL', dir: 'rtl'},
]
for (const {path, lang, dir} of coachLocales) {
  const page = readPage(path)
  checkStoreLinks(path, {token: 'site_coaches', source: 'dee_training', medium: 'organic_web', campaign: 'coaches'})
  assert.match(page, new RegExp(`<html lang="${lang}" dir="${dir}"`), `${path}: wrong lang or dir`)
  assert.equal((page.match(/<h1\b/g) ?? []).length, 1, `${path}: expected one h1`)
  assert(page.includes('href="https://ig.me/m/deemuaythai"'), `${path}: missing Instagram DM link`)
  assert.match(page, /href="mailto:support@dee\.training\?subject=[^"]+"/, `${path}: missing mailto link`)
  assert(!page.includes('\u2014'), `${path}: contains an em dash`)
  for (const {slug, lang: alternate} of coachLocales) {
    const href = slug ? `https://dee.training/${slug}/coaches/` : 'https://dee.training/coaches/'
    assert(page.includes(`hreflang="${alternate === 'en-GB' ? 'en' : alternate}" href="${href}"`), `${path}: missing hreflang ${alternate}`)
    assert(page.includes(`href="${href.replace('https://dee.training', '')}"`), `${path}: missing language switcher link to ${href}`)
  }
  assert.doesNotMatch(page, /<meta name="robots" content="noindex/, `${path}: should be indexable`)
}
assert.match(readPage('coaches'), /<h1 id="coaches-title">Coach Muay Thai\? Dee Pro is free for you\./)
assert.match(readPage('coaches'), /subject=Dee%20coach%20programme/)
const sitemap = readFileSync(join(dist, 'sitemap-0.xml'), 'utf8')
for (const {slug} of coachLocales) {
  assert(sitemap.includes(slug ? `https://dee.training/${slug}/coaches/` : 'https://dee.training/coaches/'), `sitemap missing coaches page ${slug}`)
}

console.log('Passed: four paid campaign routes, ten creator code pages, the solo guide and seven coaches pages have attributed store links; guide is indexable and linked.')
