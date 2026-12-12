'use strict';
/* global ILS_LANGS, ILS_DEFAULT_LANGS, ILS_TZ, ilsCountryCode, ilsAcceptLanguage */

const EXT_ORIGIN = browser.runtime.getURL('');
const msg = (k, a) => browser.i18n.getMessage(k, a) || k;
const FETCH_TIMEOUT_MS = 8000;
const IP_WATCH_MS = 45 * 1000;        // co ile sprawdzamy, czy zmieniło się IP (lekkie zapytanie)
const FULL_RECHECK_MS = 30 * 60 * 1000; // pełne sprawdzenie co 30 min nawet bez zmiany IP
const MIN_RESPONSES = 3;              // minimum serwisów, które muszą odpowiedzieć

/* Serwisy do sprawdzania kraju. Parser jest ogólny i szuka typowych nazw pól. */
const SERVICES = [
  { id: 'mullvad', name: 'am.i.mullvad.net', url: 'https://am.i.mullvad.net/json' },
  { id: 'ipinfo', name: 'ipinfo.io', url: 'https://ipinfo.io/json' },
  { id: 'countryis', name: 'country.is', url: 'https://api.country.is/' },
  { id: 'ipwhois', name: 'ipwho.is', url: 'https://ipwho.is/' },
  { id: 'geojs', name: 'geojs.io', url: 'https://get.geojs.io/v1/ip/geo.json' },
  { id: 'freeipapi', name: 'freeipapi.com', url: 'https://free.freeipapi.com/api/json' },
  { id: 'cftrace', name: 'cloudflare trace', url: 'https://www.cloudflare.com/cdn-cgi/trace', text: true },
  { id: 'ifconfig', name: 'ifconfig.co', url: 'https://ifconfig.co/json' },
  { id: 'ipsb', name: 'ip.sb', url: 'https://api.ip.sb/geoip' }
];
const IP_WATCH = [
  { url: 'https://www.cloudflare.com/cdn-cgi/trace', text: true },
  { url: 'https://api.ipify.org?format=json' },
  { url: 'https://am.i.mullvad.net/json' }
];

const DEFAULTS = { enabled: true, spoofTz: true, override: '', exclude: [], uiLang: '' };

/* Hosty, na których niczego nie zmieniamy (ani nagłówka, ani JS). Widżety anty-botowe
 * wykrywają podmienione funkcje i odrzucają weryfikację. Pasuje host i jego subdomeny. */
const BUILTIN_EXCLUDE = ['challenges.cloudflare.com', 'hcaptcha.com', 'recaptcha.net', 'arkoselabs.com', 'funcaptcha.com'];
const allExcluded = () => BUILTIN_EXCLUDE.concat(Array.isArray(state.opts.exclude) ? state.opts.exclude : []);
function hostExcluded(url) {
  if (!url) return false;
  let host;
  try { host = new URL(url).hostname; } catch (e) { return false; }
  if (!host) return false;
  return allExcluded().some(h => host === h || host.endsWith('.' + h));
}

const state = {
  opts: Object.assign({}, DEFAULTS),
  last: null,        // wynik ostatniego wykrywania
  header: null,      // aktualny Accept-Language (null = nie zmieniamy)
  pageCfg: null,     // konfiguracja wysyłana do stron
  checking: false,
  watchIps: {},
  lastFullCheck: 0,
  tabStatus: {}      // tabId -> {status, url, cfgKey}
};
let registration = null;

/* ---------- pomocnicze ---------- */

function validTz(tz) {
  if (typeof tz !== 'string' || !tz) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch (e) { return false; }
}

function pickField(obj, names) {
  for (const n of names) {
    const parts = n.split('.');
    let v = obj;
    for (const p of parts) { v = (v && typeof v === 'object') ? v[p] : undefined; }
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

function parseGeneric(json) {
  if (!json || typeof json !== 'object') return null;
  if (json.success === false || json.error === true || json.status === 'fail') return null;
  let country = null;
  const loc = (json.location && typeof json.location === 'object') ? json.location : {};
  for (const f of ['country_code', 'countryCode', 'country_iso', 'country_code2', 'cc', 'country', 'country_name', 'countryName']) {
    const c = ilsCountryCode(json[f]) || ilsCountryCode(loc[f]);
    if (c) { country = c; break; }
  }
  let tz = pickField(json, ['timezone.id', 'timezone.name', 'timezone', 'location.timezone', 'timeZone', 'time_zone.name', 'time_zone', 'timeZones.0']);
  if (typeof tz !== 'string' || !validTz(tz)) tz = null;
  const ip = pickField(json, ['ip', 'ipAddress', 'clientIp', 'query']);
  let extra = null;
  if ('mullvad_exit_ip' in json) {
    extra = json.mullvad_exit_ip
      ? { key: 'mullvadYes', host: typeof json.mullvad_exit_ip_hostname === 'string' ? json.mullvad_exit_ip_hostname : '' }
      : { key: 'mullvadNo', host: '' };
  }
  return country ? { country, tz, ip: typeof ip === 'string' ? ip : null, extra } : null;
}

async function fetchJson(url, asText) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const r = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: ctrl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (!asText) return await r.json();
    // format "klucz=wartość" w liniach (Cloudflare /cdn-cgi/trace)
    const obj = {};
    for (const line of (await r.text()).split('\n')) {
      const i = line.indexOf('=');
      if (i > 0) obj[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    if (obj.loc) obj.country_code = obj.loc;
    return obj;
  } finally {
    clearTimeout(t);
  }
}

async function queryService(svc) {
  const t0 = Date.now();
  try {
    const json = await fetchJson(svc.url, svc.text);
    const p = parseGeneric(json);
    if (!p) {
      // fragment odpowiedzi, żeby w popupie było widać przyczynę (np. komunikat o limicie)
      let detail = '';
      try { detail = JSON.stringify(json).slice(0, 120); } catch (e) { /* ignore */ }
      return { id: svc.id, name: svc.name, ok: false, err: { key: 'errNoCountry', detail }, ms: Date.now() - t0 };
    }
    return Object.assign({ id: svc.id, name: svc.name, ok: true, ms: Date.now() - t0 }, p);
  } catch (e) {
    return { id: svc.id, name: svc.name, ok: false, err: (e && e.name === 'AbortError') ? { key: 'errTimeout' } : String(e && e.message || e), ms: Date.now() - t0 };
  }
}

/* Głosowanie: min. 3 odpowiedzi, zwycięzca musi mieć >=2 głosy i więcej niż drugi. */
function decide(results) {
  const ok = results.filter(r => r.ok);
  const votes = {};
  for (const r of ok) votes[r.country] = (votes[r.country] || 0) + 1;
  const ranking = Object.entries(votes).sort((a, b) => b[1] - a[1]);
  const res = { votes, responses: ok.length, country: null, tz: null, decided: false, reason: null };
  if (ok.length < MIN_RESPONSES) {
    res.reason = { key: 'reasonFew', args: [String(ok.length), String(results.length), String(MIN_RESPONSES)] };
    return res;
  }
  const [top, second] = ranking;
  if (!top || top[1] < 2 || (second && second[1] >= top[1])) {
    res.reason = { key: 'reasonDisagree', args: [ranking.map(([c, n]) => c + '×' + n).join(', ')] };
    return res;
  }
  res.country = top[0];
  res.decided = true;
  res.reason = { key: 'reasonDecided', args: [String(top[1]), String(ok.length), top[0]] };
  // strefa czasowa: najczęstsza wśród serwisów zgodnych co do kraju
  const tzVotes = {};
  for (const r of ok) if (r.country === res.country && r.tz) tzVotes[r.tz] = (tzVotes[r.tz] || 0) + 1;
  const tzTop = Object.entries(tzVotes).sort((a, b) => b[1] - a[1])[0];
  res.tz = tzTop ? tzTop[0] : (ILS_TZ[res.country] || null);
  return res;
}

/* ---------- stosowanie konfiguracji ---------- */

function effective() {
  const o = state.opts;
  if (!o.enabled) return null;
  let country = null, tz = null, source = '';
  if (o.override) {
    country = o.override; tz = ILS_TZ[country] || null; source = 'srcManual';
  } else if (state.last && state.last.country) {
    country = state.last.country; tz = state.last.tz || ILS_TZ[country] || null;
    source = state.last.decided ? 'srcAuto' : 'srcAutoPrev';
  } else {
    return null;
  }
  const languages = (ILS_LANGS[country] || ILS_DEFAULT_LANGS).slice();
  return {
    country, source,
    languages,
    header: ilsAcceptLanguage(languages),
    timezone: (o.spoofTz && validTz(tz)) ? tz : null
  };
}

async function apply() {
  const eff = effective();
  state.header = eff ? eff.header : null;
  const cfg = eff ? { enabled: true, languages: eff.languages, timezone: eff.timezone, exclude: allExcluded() } : null;
  const changed = JSON.stringify(cfg) !== JSON.stringify(state.pageCfg);
  state.pageCfg = cfg;

  if (changed || !registration) {
    if (registration) { try { await registration.unregister(); } catch (e) { /* ignore */ } registration = null; }
    if (cfg) {
      try {
        registration = await browser.contentScripts.register({
          matches: ['<all_urls>'],
          js: [{ code: 'var __ILS_CFG = ' + JSON.stringify(cfg) + ';' }, { file: 'bridge.js' }],
          runAt: 'document_start',
          allFrames: true,
          matchAboutBlank: true
        });
      } catch (e) {
        console.error('[ILS] contentScripts.register', e);
      }
    }
  }

  // ikona
  try {
    const txt = eff ? eff.country : (state.opts.enabled ? '?' : 'off');
    await browser.browserAction.setBadgeText({ text: txt });
    let color = '#718096';
    if (eff) color = state.opts.override ? '#805ad5' : (state.last && state.last.decided ? '#2f855a' : '#c05621');
    await browser.browserAction.setBadgeBackgroundColor({ color });
    await browser.browserAction.setTitle({ title: msg('extName') + (eff ? ' – ' + eff.country + ' – ' + eff.header : '') });
  } catch (e) { /* ignore */ }
}

async function fullCheck(reason) {
  if (state.checking) return state.last;
  state.checking = true;
  try {
    const results = await Promise.all(SERVICES.map(queryService));
    const d = decide(results);
    const prev = state.last;
    const last = {
      time: Date.now(), trigger: reason || '', results,
      votes: d.votes, responses: d.responses, decided: d.decided, reason: d.reason,
      country: d.decided ? d.country : (prev ? prev.country : null),
      tz: d.decided ? d.tz : (prev ? prev.tz : null),
      ip: (results.find(r => r.ok && r.ip) || {}).ip || null
    };
    state.last = last;
    state.lastFullCheck = Date.now();
    await browser.storage.local.set({ last });
    await apply();
    return last;
  } finally {
    state.checking = false;
  }
}

async function watchIp() {
  // IP porównujemy osobno dla każdego źródła (jedno może zwracać IPv4, inne IPv6).
  for (const w of IP_WATCH) {
    try {
      const j = await fetchJson(w.url, w.text);
      const ip = j && j.ip;
      if (typeof ip !== 'string') continue;
      const prev = state.watchIps[w.url];
      state.watchIps[w.url] = ip;
      if (prev !== undefined && prev !== ip) return fullCheck('trigIp');
      break;
    } catch (e) { /* następny URL */ }
  }
  if (Date.now() - state.lastFullCheck > FULL_RECHECK_MS) return fullCheck('trigPeriodic');
}

/* ---------- Accept-Language ---------- */

browser.webRequest.onBeforeSendHeaders.addListener((d) => {
  if (!state.header) return {};
  // własne zapytania rozszerzenia (wykrywanie IP) zostawiamy bez zmian
  if (d.tabId === -1 && ((d.originUrl && d.originUrl.startsWith(EXT_ORIGIN)) || (d.documentUrl && d.documentUrl.startsWith(EXT_ORIGIN)))) return {};
  if (hostExcluded(d.url) || hostExcluded(d.documentUrl) || hostExcluded(d.originUrl)) return {};
  if (Array.isArray(d.frameAncestors) && d.frameAncestors.some(a => hostExcluded(a.url))) return {};
  const h = d.requestHeaders || [];
  let found = false;
  for (const x of h) {
    if (x.name.toLowerCase() === 'accept-language') { x.value = state.header; found = true; }
  }
  if (!found) h.push({ name: 'Accept-Language', value: state.header });
  return { requestHeaders: h };
}, { urls: ['<all_urls>'] }, ['blocking', 'requestHeaders']);

/* ---------- komunikacja ---------- */

browser.runtime.onMessage.addListener((m, sender) => {
  if (!m || typeof m !== 'object') return;
  switch (m.type) {
    case 'injected': {
      if (sender.tab && sender.frameId === 0) {
        state.tabStatus[sender.tab.id] = { status: m.status, seen: m.seen || null, cfgKey: JSON.stringify(state.pageCfg), time: Date.now() };
      }
      return;
    }
    case 'getState': {
      const eff = effective();
      const ts = m.tabId != null ? state.tabStatus[m.tabId] : null;
      return Promise.resolve({
        opts: state.opts, last: state.last, eff, checking: state.checking,
        services: SERVICES.map(s => ({ id: s.id, name: s.name })),
        countries: Object.keys(ILS_LANGS).sort(),
        builtinExclude: BUILTIN_EXCLUDE,
        tab: ts ? { status: ts.status, seen: ts.seen, stale: ts.cfgKey !== JSON.stringify(state.pageCfg) } : null
      });
    }
    case 'checkNow':
      return fullCheck('trigManual').then(() => true);
    case 'setOption': {
      if (!(m.key in DEFAULTS)) return;
      if (m.key === 'uiLang' && !['', 'en', 'pl', 'de', 'fr', 'es', 'it', 'pt-BR', 'ru', 'ja', 'zh-CN', 'ko'].includes(m.value)) return;
      if (m.key === 'exclude') {
        if (!Array.isArray(m.value)) return;
        m.value = [...new Set(m.value.filter(x => typeof x === 'string' && /^[a-z0-9.-]+$/i.test(x)).map(x => x.toLowerCase()))];
      }
      state.opts[m.key] = m.value;
      return browser.storage.local.set({ opts: state.opts }).then(apply).then(() => true);
    }
  }
});

browser.tabs.onRemoved.addListener((id) => { delete state.tabStatus[id]; });

/* ---------- start ---------- */

(async function init() {
  const s = await browser.storage.local.get(['opts', 'last']);
  state.opts = Object.assign({}, DEFAULTS, s.opts || {});
  state.last = s.last || null;
  await apply();             // od razu ostatni znany kraj, zanim wykrywanie się skończy
  await fullCheck('trigStart');
  setInterval(() => { watchIp().catch(e => console.error('[ILS] watch', e)); }, IP_WATCH_MS);
})().catch(e => console.error('[ILS] init', e));

if (typeof module !== 'undefined') module.exports = { parseGeneric, decide };
