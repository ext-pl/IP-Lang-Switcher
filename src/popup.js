'use strict';
const $ = (id) => document.getElementById(id);
let tabId = null;
let tabHost = '';

/* --- tłumaczenia: język przeglądarki albo wybrany ręcznie (en / pl) --- */
const UI_LANGS = ['en', 'pl', 'de', 'fr', 'es', 'it', 'pt-BR', 'ru', 'ja', 'zh-CN', 'ko'];   // kod BCP 47; folder w _locales używa podkreślnika (pt_BR)
let dict = null;                                  // null = browser.i18n (język przeglądarki)
let uiLang = browser.i18n.getUILanguage();
let regionNames = null;

async function loadLang(choice) {
  dict = null;
  uiLang = browser.i18n.getUILanguage();
  if (UI_LANGS.includes(choice)) {
    try {
      const r = await fetch(browser.runtime.getURL('_locales/' + choice.replace('-', '_') + '/messages.json'));
      dict = await r.json();
      uiLang = choice;
    } catch (e) { dict = null; }
  }
  document.documentElement.lang = uiLang;
  try { regionNames = new Intl.DisplayNames([uiLang, 'en'], { type: 'region' }); } catch (e) { regionNames = null; }
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = msg(el.dataset.i18n);
  // lista krajów zależy od języka – zostanie zbudowana od nowa w render()
  const sel = $('override');
  while (sel.options.length > 1) sel.remove(1);
}

function msg(key, args) {
  const e = dict && dict[key];
  if (e && typeof e.message === 'string') {
    const ph = e.placeholders || {};
    return e.message.replace(/\$(\w+)\$/g, (all, name) => {
      const p = ph[name.toLowerCase()];
      if (!p) return all;
      return String(p.content).replace(/\$(\d)/g, (x, i) => (args && args[i - 1] != null) ? String(args[i - 1]) : '');
    });
  }
  return browser.i18n.getMessage(key, args) || key;
}

const flag = (cc) => (cc && /^[A-Z]{2}$/.test(cc)) ? String.fromCodePoint(...[...cc].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '🌐';
const cname = (cc) => { try { return regionNames ? regionNames.of(cc) : cc; } catch (e) { return cc; } };

function td(text, cls) { const e = document.createElement('td'); e.textContent = text; if (cls) e.className = cls; return e; }

function tabText(t, eff, opts) {
  if (!opts.enabled) return [msg('tabGlobalOff'), 'muted'];
  if (!t) return [msg('tabNoData'), 'warn'];
  const st = String(t.status || '');
  if (st === 'excluded') return [msg('tabExcluded'), 'muted'];
  if (st === 'noreply') return [msg('tabNoReply'), 'warn'];
  if (st === 'empty') return [msg('tabEmpty'), 'warn'];
  if (st.startsWith('error:')) return [msg('tabError', [st.slice(6)]), 'warn'];
  if (t.stale) return [msg('tabStale'), 'warn'];
  const method = st.startsWith('ok:') ? ' [' + st.slice(3) + ']' : '';
  // porównanie z tym, co strona faktycznie widzi
  if (eff && t.seen) {
    const bad = t.seen.lang !== eff.languages[0] || (eff.timezone && t.seen.tz !== eff.timezone);
    if (bad) return [msg('tabMismatch', [t.seen.lang, t.seen.tz]) + method, 'warn'];
  }
  return [msg('tabOk') + method, 'good'];
}

// teksty zapisane przez tło: obiekt {key,...} (tłumaczony tutaj) albo zwykły napis (starsze wersje, błędy sieci)
function extraText(x) {
  if (!x) return '';
  if (typeof x === 'string') return x;
  return msg(x.key) + (x.host ? ' (' + x.host + ')' : '');
}
function errText(x) {
  if (x && typeof x === 'object') return msg(x.key) + (x.detail ? ': ' + x.detail : '');
  return String(x || '');
}

async function render() {
  const s = await browser.runtime.sendMessage({ type: 'getState', tabId });
  const want = s.opts.uiLang || '';
  if (want !== (dict ? uiLang : '')) await loadLang(want);

  const eff = s.eff;
  $('flag').textContent = eff ? flag(eff.country) : '🌐';
  $('country').textContent = eff ? (cname(eff.country) + ' (' + eff.country + ')') : (s.opts.enabled ? msg('noResult') : msg('disabled'));
  $('source').textContent = s.checking ? msg('checking') : (eff ? msg('sourceLabel', [msg(eff.source)]) : '');
  $('header').textContent = eff ? eff.header : msg('unchanged');
  $('langs').textContent = eff ? JSON.stringify(eff.languages) : msg('unchanged');
  $('tz').textContent = eff && eff.timezone ? eff.timezone : msg('unchanged');

  const [tt, tc] = tabText(s.tab, eff, s.opts);
  $('tab').textContent = tt; $('tab').className = tc;

  const last = s.last;
  const r = last && last.reason;
  $('reason').textContent = !last ? msg('notChecked') : (r && typeof r === 'object' ? msg(r.key, r.args) : String(r || ''));
  $('reason').className = last && last.decided ? 'muted' : 'warn';
  const tb = $('results').querySelector('tbody');
  tb.textContent = '';
  if (last && last.results) {
    for (const x of last.results) {
      const tr = document.createElement('tr');
      tr.appendChild(td(x.name));
      tr.appendChild(td(x.ok ? x.country : '✗', x.ok ? 'ok' : 'bad'));
      const ex = extraText(x.extra);
      tr.appendChild(td(x.ok ? ((x.ip || '') + (ex ? ' · ' + ex : '') + (x.tz ? ' · ' + x.tz : '')) : errText(x.err), 'ip'));
      tr.appendChild(td(String(x.ms)));
      tb.appendChild(tr);
    }
    $('time').textContent = msg('checkedAt', [new Date(last.time).toLocaleTimeString(uiLang)]) + (last.trigger ? ' (' + msg(last.trigger) + ')' : '');
  }

  /* --- przełączniki --- */
  $('enabled').checked = !!s.opts.enabled;
  $('spoofTz').checked = !!s.opts.spoofTz;
  $('uiLang').value = want;

  // strona bieżącej karty: zapamiętywane na stałe (lista wyjątków)
  const list = Array.isArray(s.opts.exclude) ? s.opts.exclude : [];
  const site = $('siteEnabled');
  if (tabHost) {
    $('siteLabel').textContent = msg('lblSiteEnabled', [tabHost]);
    site.disabled = false;
    const matches = (h) => tabHost === h || tabHost.endsWith('.' + h);   // wyjątek obejmuje też subdomeny
    site.checked = !list.some(matches);
    site.onchange = async (e) => {
      const next = e.target.checked ? list.filter(h => !matches(h)) : list.concat([tabHost]);
      await setOpt('exclude', next);
    };
    $('siteRow').className = '';
  } else {
    $('siteLabel').textContent = msg('lblSiteNone');
    site.disabled = true; site.checked = false; site.onchange = null;
    $('siteRow').className = 'off';
  }

  const sel = $('override');
  if (sel.options.length === 1) {
    const cl = s.countries.map(cc => [cc, cname(cc)]).sort((a, b) => a[1].localeCompare(b[1], uiLang));
    for (const [cc, name] of cl) {
      const o = document.createElement('option');
      o.value = cc; o.textContent = flag(cc) + ' ' + name + ' (' + cc + ')';
      sel.appendChild(o);
    }
  }
  sel.value = s.opts.override || '';
}

async function setOpt(key, value) { await browser.runtime.sendMessage({ type: 'setOption', key, value }); await render(); }

document.addEventListener('DOMContentLoaded', async () => {
  try { const pi = await browser.runtime.getPlatformInfo(); if (pi.os === 'android') document.body.classList.add('mobile'); } catch (e) { /* ignore */ }
  try {
    const [t] = await browser.tabs.query({ active: true, currentWindow: true });
    tabId = t ? t.id : null;
    const u = t && t.url ? new URL(t.url) : null;
    tabHost = (u && /^https?:$/.test(u.protocol)) ? u.hostname.toLowerCase() : '';
  } catch (e) { /* ignore */ }
  await loadLang('');
  $('enabled').addEventListener('change', e => setOpt('enabled', e.target.checked));
  $('spoofTz').addEventListener('change', e => setOpt('spoofTz', e.target.checked));
  $('override').addEventListener('change', e => setOpt('override', e.target.value));
  $('uiLang').addEventListener('change', e => setOpt('uiLang', e.target.value));
  $('check').addEventListener('click', async () => {
    $('check').disabled = true; $('source').textContent = msg('checking');
    try { await browser.runtime.sendMessage({ type: 'checkNow' }); } finally { $('check').disabled = false; await render(); }
  });
  $('reload').addEventListener('click', async () => { if (tabId != null) { await browser.tabs.reload(tabId); window.close(); } });
  await render();
});
