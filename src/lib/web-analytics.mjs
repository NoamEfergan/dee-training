// Aggregate acquisition measurement. No cookies, storage, identity joins or raw query data.
// Creator follower pages from the `creators` map in src/pages/get/[campaign].astro.
// scripts/check-web-analytics.mjs fails when the two lists differ.
export const creatorSlugs = ['nikita', 'liam', 'tiernan', 'sami', 'aidan', 'neks', 'zoee', 'franck', 'gregg', 'kevin', 'alberto', 'josecarlos', 'alex', 'julio'];
export const pages = new Set([...creatorSlugs.map(slug => `/get/${slug}/`), '/', '/practice/', '/solo-muay-thai-workout/', '/muay-thai-round-timer/', '/get/meta_guess/', '/get/meta_between/', '/get/meta_heard/', '/get/meta_audio_round_v1/', '/es/', '/fr/', '/de/', '/nl/', '/pt-br/', '/he/', '/try/', '/privacy/', '/terms/', '/support/', '/press/', '/press/duo/', '/press/reaction-rounds/', '/PrivacyPolicy/', '/TermsAndConditions/']);
export function pageContext(href) {
  const url = new URL(href);
  if (url.hostname !== 'dee.training') return null;
  const pathname = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  if (!pages.has(pathname)) return null;
  const slug = pathname.startsWith('/get/') ? pathname.split('/')[2] : null;
  // Creator pages use the same creator_<slug> token as their store links.
  const campaign = slug ? (creatorSlugs.includes(slug) ? `creator_${slug}` : slug) : pathname === '/solo-muay-thai-workout/' ? 'solo_muay_thai_workout' : pathname === '/muay-thai-round-timer/' ? 'round_timer' : 'none';
  return { hostname: 'dee.training', pathname, url: `https://dee.training${pathname}`, campaign, qa: url.searchParams.get('qa') === 'growth' };
}
export function storeDestination(href) {
  const url = new URL(href);
  if (url.protocol !== 'https:') return null;
  if (url.hostname === 'apps.apple.com' && /\/id6788483296\/?$/.test(url.pathname)) return 'app_store';
  // A creator page's iPhone offer-code link. Only the label is sent, never the code.
  if (url.hostname === 'apps.apple.com' && /^\/redeem\/?$/.test(url.pathname) && url.searchParams.get('id') === '6788483296') return 'app_store_redeem';
  if (url.hostname === 'play.google.com' && url.pathname === '/store/apps/details' && url.searchParams.get('id') === 'dev.nowham.dee') return 'google_play';
  return null;
}
export function eventPayload(context, name, session, store) {
  const {qa, ...properties} = context;
  return {events: [{name: qa ? `Dee.Web.QA.${name}` : name, client_event_id: crypto.randomUUID(), timestamp: new Date().toISOString(), user_id: session, session_id: session, platform: 'web', environment: 'production', properties: {...properties, ...(store ? {store} : {}), measurement_version: 'growth_web_v1', traffic_type: qa ? 'qa' : 'public'}}]};
}
export function startAnalytics({apiKey, window: win = window, document: doc = document, fetch: send = fetch}) {
  if (!apiKey || win.navigator.doNotTrack === '1' || win.navigator.globalPrivacyControl === true) return;
  const context = pageContext(win.location.href);
  if (!context) return;
  const session = crypto.randomUUID(); // Deliberately resets on every full-page navigation.
  const emit = (name, store) => {
    void send('https://ingest.mostlygoodmetrics.com/v1/events', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
      headers: {'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'X-MGM-Platform': 'web', 'X-MGM-Bundle-Id': 'dee.training'},
      body: JSON.stringify(eventPayload(context, name, session, store)),
    }).catch(() => {}); // Navigation remains available when reporting is blocked.
  };
  emit('page_view');
  // Page scripts report their own events with `document.dispatchEvent(new CustomEvent('dee:track', {detail: {name}}))`.
  doc.addEventListener('dee:track', event => {
    const name = event.detail?.name;
    if (name === 'Dee.Web.TimerStarted') emit(name);
  });
  doc.addEventListener('click', event => {
    if (!(event.target instanceof win.Element)) return;
    const anchor = event.target.closest('a[href]');
    if (!anchor) return;
    const store = storeDestination(anchor.href);
    if (store) emit('Dee.Web.StoreClicked', store);
  });
}
